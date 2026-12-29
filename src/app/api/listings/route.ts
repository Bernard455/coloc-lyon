import { getPopularityInfo } from "@/lib/popularity";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { PROPERTY_TYPE_PRIORITY, type ListingDTO, type PropertyType, type SortOption } from "@/types/listing";
import type { Prisma } from "@prisma/client";
import { amenityFlagsFromListing, amenityWhere, parseAmenities } from "@/lib/amenities";
import { z } from "zod";
import { getCurrentActor } from "@/lib/adminAuth";
import { listingInputSchema } from "@/lib/listingInput";
import { addListingDecision } from "@/lib/memberListings";
import { countRecentListings, createListing, findExistingListing } from "@/lib/listingService";
import { cleanTitle, titleProblem } from "@/lib/listingTitle";
import { newPhotosSchema } from "@/lib/listingPhotos";
import { saveWithPhotos } from "@/lib/photoStorage";
import { publicListingWhere, visibilitySchema } from "@/lib/listingVisibility";
import { gradeReadings, readingSchema } from "@/lib/siteLearning";
import { closestFirst, OTHERS_SHOWN } from "@/lib/otherListings";
import { fitsBudget, parsePeople, parsePositiveNumber, personalRentEuros } from "@/lib/groupRent";

export const dynamic = "force-dynamic";

function buildOrderBy(sort: SortOption): Prisma.ListingOrderByWithRelationInput[] {
  switch (sort) {
    case "price_asc":
      return [{ totalRent: "asc" }];
    case "price_desc":
      return [{ totalRent: "desc" }];
    case "surface_desc":
      return [{ surfaceM2: "desc" }];
    case "rooms_desc":
      return [{ numberOfRooms: "desc" }];
    case "date_desc":
      return [{ externalPublishedAt: "desc" }, { createdAt: "desc" }];
    case "distance_school_asc":
      return [{ distanceSchoolsM: "asc" }];
    case "commute_asc":
      return [{ centerCommuteMin: "asc" }];
    default:
      return [{ totalRent: "asc" }];
  }
}

function toDTO(listing: any, groupSize: number): ListingDTO {
  const numberOfRooms = listing.numberOfRooms || 1;
  return {
    id: listing.id,
    title: listing.title,
    description: listing.description,
    propertyType: listing.propertyType,
    totalRentEuros: listing.totalRent / 100,
    pricePerPersonEuros: personalRentEuros({ totalRent: listing.totalRent, propertyType: listing.propertyType, numberOfRooms }, groupSize),
    chargesIncluded: listing.chargesIncluded,
    surfaceM2: listing.surfaceM2,
    numberOfRooms,
    numberOfBathrooms: listing.numberOfBathrooms,
    floor: listing.floor,
    furnished: listing.furnished,
    dpeRating: listing.dpeRating,
    fourthRoomStatus: listing.fourthRoomStatus,
    fourthRoomNote: listing.fourthRoomNote,
    address: listing.address,
    city: listing.city,
    neighborhood: listing.neighborhood,
    latitude: listing.latitude,
    longitude: listing.longitude,
    distanceMetroM: listing.distanceMetroM,
    distanceTramM: listing.distanceTramM,
    distanceShopsM: listing.distanceShopsM,
    distanceSchoolsM: listing.distanceSchoolsM,
    centerCommuteMin: listing.centerCommuteMin,
    mainPhotoUrl: listing.mainPhotoUrl,
    photos: (listing.photos ?? []).map((p: any) => p.url),
    contact: {
      name: listing.contactName,
      phone: listing.contactPhone,
      email: listing.contactEmail,
      whatsapp: listing.contactWhatsapp,
      formUrl: listing.contactFormUrl,
      agencyName: listing.agencyName,
      openingHours: listing.openingHours
    },
    source: listing.source,
    sourceUrl: listing.sourceUrl,
    publishedAt: listing.externalPublishedAt ? listing.externalPublishedAt.toISOString() : null,
    isSuspicious: listing.isSuspicious,
    popularity: getPopularityInfo(listing._count?.favorites ?? 0),
    amenities: amenityFlagsFromListing(listing)
  };
}

/** Charge ces annonces et les rend dans l'ordre demandé. */
async function loadDTOs(ids: string[], groupSize: number): Promise<ListingDTO[]> {
  if (ids.length === 0) return [];
  const rows = await prisma.listing.findMany({
    where: { id: { in: ids } },
    include: {
      photos: { orderBy: { position: "asc" } },
      _count: { select: { favorites: true } }
    }
  });
  return rows.sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id)).map((l) => toDTO(l, groupSize));
}

export async function GET(req: NextRequest) {
  const params = req.nextUrl.searchParams;

  const cities = (params.get("cities") || "").split(",").filter(Boolean);
  const groupSize = parsePeople(params.get("groupSize"), 4);
  // Loyer absent ou invalide = pas de limite
  const maxPerPerson = parsePositiveNumber(params.get("maxPricePerPersonEuros"));
  const maxTotal = parsePositiveNumber(params.get("maxTotalRentEuros"));
  const numberOfRooms = (params.get("numberOfRooms") || String(groupSize)).split(",").map(Number).filter(Number.isInteger);
  const propertyTypes = (params.get("propertyTypes") || "").split(",").filter(Boolean) as PropertyType[];
  const onlyFourCompatible = params.get("onlyFourCompatible") === "true";
  const amenities = parseAmenities(params.get("amenities"));
  const sort = (params.get("sort") || "price_asc") as SortOption;
  const page = Math.max(1, Math.floor(parsePositiveNumber(params.get("page")) ?? 1));
  const pageSize = Math.min(48, Math.max(1, Math.floor(parsePositiveNumber(params.get("pageSize")) ?? 24)));

  const online = publicListingWhere();
  const whereAnyRent: Prisma.ListingWhereInput = {
    ...online,
    city: cities.length ? { in: cities, mode: "insensitive" } : undefined,
    numberOfRooms: { in: numberOfRooms },
    propertyType: propertyTypes.length ? { in: propertyTypes } : undefined,
    ...(onlyFourCompatible ? { fourthRoomStatus: "COMPATIBLE" } : {}),
    ...amenityWhere(amenities)
  };

  // Logements des mêmes villes que les autres critères écartent : l'accueil les signale.
  const whereCities: Prisma.ListingWhereInput = { ...online, city: whereAnyRent.city };

  const select = { id: true, totalRent: true, propertyType: true, numberOfRooms: true } as const;
  const [totalInCities, candidates] = await Promise.all([
    prisma.listing.count({ where: whereCities }),
    prisma.listing.findMany({
      where: whereAnyRent,
      select,
      orderBy: buildOrderBy(sort)
    })
  ]);

  // Une chambre, une colocation et un logement entier ne se partagent pas pareil :
  // budget et tri par prix se calculent sur ce que chacun paie, avant la pagination.
  const rentOf = new Map(candidates.map((c) => [c.id, personalRentEuros(c, groupSize)]));
  const matching = candidates.filter((c) => fitsBudget(c, groupSize, maxPerPerson, maxTotal));
  if (sort === "price_asc" || sort === "price_desc") {
    const direction = sort === "price_asc" ? 1 : -1;
    matching.sort(
      (a, b) =>
        direction * (rentOf.get(a.id)! - rentOf.get(b.id)!) ||
        PROPERTY_TYPE_PRIORITY[a.propertyType] - PROPERTY_TYPE_PRIORITY[b.propertyType]
    );
  }
  const total = matching.length;
  const pageIds = matching.slice((page - 1) * pageSize, page * pageSize).map((c) => c.id);

  const listings = await loadDTOs(pageIds, groupSize);

  // Aucun résultat : on propose les logements les plus proches de la recherche, dans les mêmes villes.
  const inCities = total === 0 && totalInCities > 0 ? await prisma.listing.findMany({ where: whereCities, select }) : [];
  const others = await loadDTOs(closestFirst(inCities, groupSize).slice(0, OTHERS_SHOWN).map((l) => l.id), groupSize);

  // Aucun résultat : on indique le loyer le plus bas pour ces critères, s'il y en a un.
  const cheapestPerPersonEuros = total === 0 && candidates.length > 0 ? Math.min(...rentOf.values()) : null;

  return NextResponse.json({ listings, total, page, pageSize, cheapestPerPersonEuros, others, otherCount: totalInCities - total });
}

const differentSchema = z.object({ confirmDifferent: z.literal(true) });

/**
 * POST /api/listings — ajout d'un logement par un membre connecté. L'annonce
 * lui appartient (« Mes annonces ») ; elle est publique ou réservée à un de
 * ses groupes pendant 24 h (voir listingVisibility.ts).
 * 409 = déjà sur le site. Une simple ressemblance peut être contestée : l'annonce
 * attend alors la vérification de l'équipe.
 */
export async function POST(req: NextRequest) {
  const actor = await getCurrentActor();
  if (!actor.userId) return NextResponse.json({ error: "Connecte-toi pour ajouter un logement" }, { status: 401 });

  const body = await req.json().catch(() => null);
  const parsed = listingInputSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Certaines informations sont invalides", details: parsed.error.flatten() }, { status: 400 });
  }

  const uploaded = newPhotosSchema.safeParse(body);
  if (!uploaded.success) return NextResponse.json({ error: "Une des photos n'est pas valide." }, { status: 400 });

  const audience = visibilitySchema.safeParse(body);
  if (!audience.success) return NextResponse.json({ error: "Choisis un groupe, ou publie pour tout le monde." }, { status: 400 });
  const { visibility, groupId } = audience.data;
  if (visibility !== "PUBLIC" && !actor.groupIds.includes(groupId ?? "")) {
    return NextResponse.json({ error: "Tu n'es pas membre de ce groupe" }, { status: 403 });
  }

  const decision = addListingDecision(actor, await countRecentListings(actor.userId));
  if (!decision.allowed) return NextResponse.json({ error: decision.reason }, { status: 429 });

  const problem = titleProblem(parsed.data.title);
  if (problem) return NextResponse.json({ error: problem }, { status: 400 });
  const data = { ...parsed.data, title: cleanTitle(parsed.data.title), photos: [] };
  const { newPhotos, photoHashes } = uploaded.data;

  const existing = await findExistingListing(data, photoHashes, actor);
  const contested = existing !== null && existing.reason !== "link" && differentSchema.safeParse(body).success;
  if (existing && !contested) {
    return NextResponse.json({ error: "Ce logement est déjà sur le site", existing }, { status: 409 });
  }

  // Ce qui a été lu juste ou faux dans le texte collé ; illisible = rien à apprendre.
  const reading = readingSchema.safeParse(body?.reading);
  const grade = reading.success ? gradeReadings(data.sourceUrl, reading.data, data) : null;

  // Un membre envoie ses photos : pas d'adresse d'image prise sur un autre site.
  const saved = await saveWithPhotos({ kept: [], added: newPhotos, hashes: photoHashes }, (photos) =>
    createListing({ ...data, photos }, actor, { visibility, groupId, reading: grade, contested })
  );
  if (!saved.ok) return NextResponse.json({ error: saved.error }, { status: saved.status });
  const { id, title, status, publicAt } = saved.value;
  return NextResponse.json({ listing: { id, title, status, publicAt } }, { status: 201 });
}
