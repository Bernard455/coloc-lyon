"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { signIn, useSession } from "next-auth/react";
import { ListingForm, type ListingFormInitial } from "@/components/ListingForm";
import { ShareToGroups } from "@/components/ShareToGroups";
import { SiteHeader } from "@/components/SiteHeader";
import { SOURCE_LABELS } from "@/lib/listingInput";
import { VisibilityPicker, type VisibilityChoice } from "@/components/VisibilityPicker";
import { extractListingUrl, readListing, type ParsedListing } from "@/lib/listingTextParser";
import { NO_TRUST, siteOf, type Readings, type SiteTrust, type UsedMethods } from "@/lib/siteLearning";

interface Existing {
  id: string;
  title: string;
  sameLink: boolean;
}

function toSuggested({ totalRentEuros, ...parsed }: ParsedListing): Partial<ListingFormInitial> {
  return { ...parsed, totalRent: totalRentEuros !== undefined ? Math.round(totalRentEuros * 100) : undefined };
}

/** Ce que les annonces déjà publiées ont appris sur ce site ; sans réponse, lecture stricte. */
async function fetchTrust(url: string): Promise<SiteTrust> {
  const res = await fetch(`/api/listing-hints?site=${encodeURIComponent(siteOf(url) ?? "")}`).catch(() => null);
  return (res?.ok ? await res.json().catch(() => null) : null) ?? NO_TRUST;
}

/** Ce qui a été lu avec certitude, et ce que la personne doit remplir elle-même. */
function readSummary(p: ParsedListing): { found: string[]; missing: string[] } {
  const rows: [string, string | undefined][] = [
    ["loyer", p.totalRentEuros !== undefined ? `${p.totalRentEuros.toLocaleString("fr-FR")} €` : undefined],
    ["surface", p.surfaceM2 !== undefined ? `${p.surfaceM2.toLocaleString("fr-FR")} m²` : undefined],
    ["chambres", p.numberOfRooms?.toString()],
    ["ville", p.city],
    ["code postal", p.postalCode],
    ["adresse", p.address]
  ];
  return {
    found: rows.filter(([, v]) => v !== undefined).map(([k, v]) => `${k} : ${v}`),
    missing: rows.filter(([, v]) => v === undefined).map(([k]) => k)
  };
}

/** Ajout par un membre d'un logement repéré sur un autre site. */
export default function AddListingPage() {
  const { status } = useSession();
  const [link, setLink] = useState("");
  const [text, setText] = useState("");
  const [parsed, setParsed] = useState<ParsedListing | null>(null);
  const [version, setVersion] = useState(0); // recrée le formulaire avec les nouvelles valeurs
  const [linkError, setLinkError] = useState<string | null>(null);
  const [existing, setExisting] = useState<Existing | null>(null);
  const [pending, setPending] = useState<Record<string, unknown> | null>(null);
  const [publishError, setPublishError] = useState<string | null>(null);
  const [created, setCreated] = useState<{ id: string; title: string; audience: VisibilityChoice } | null>(null);
  const [groups, setGroups] = useState<{ id: string; name: string }[]>([]);
  const [audience, setAudience] = useState<VisibilityChoice>({ visibility: "PUBLIC" });
  const [reading, setReading] = useState<{ readings: Readings; used: UsedMethods; count: number } | null>(null);
  const [filling, setFilling] = useState(false);

  const formRef = useRef<HTMLElement>(null);

  // Avec un groupe, « mon groupe d'abord » est proposé par défaut.
  useEffect(() => {
    if (status !== "authenticated") return;
    fetch("/api/groups")
      .then((r) => r.json())
      .then((data) => {
        const mine = data.groups ?? [];
        setGroups(mine);
        if (mine.length > 0) setAudience({ visibility: "GROUP_FIRST", groupId: mine[0].id });
      })
      .catch(() => setGroups([]));
  }, [status]);

  // Une fois le formulaire rempli, on y amène la personne.
  useEffect(() => {
    if (version > 0) formRef.current?.scrollIntoView({ block: "start" });
  }, [version]);

  async function prefill(e: React.FormEvent) {
    e.preventDefault();
    const url = extractListingUrl(link) ?? extractListingUrl(text);
    if (!url) {
      setLinkError("Colle le lien complet de l'annonce, il commence par https://");
      return;
    }
    setLinkError(null);
    setExisting(null);
    setFilling(true);
    const trust = await fetchTrust(url);
    setFilling(false);
    const { parsed: result, readings, used } = readListing(link, text, trust);
    setReading({ readings, used, count: trust.count });
    setParsed(result);
    setVersion((v) => v + 1);
  }

  async function create(payload: Record<string, unknown>, confirmDuplicate = false): Promise<string | null> {
    setExisting(null);
    setPublishError(null);
    const res = await fetch("/api/listings", { method: "POST", body: JSON.stringify({ ...payload, ...audience, reading: reading ? { readings: reading.readings, used: reading.used } : undefined, confirmDuplicate }) });
    const data = await res.json().catch(() => null);
    if (res.status === 409 && data?.existing) {
      setExisting(data.existing);
      setPending(payload);
      return null;
    }
    if (!res.ok) return data?.error ?? "L'annonce n'a pas été enregistrée. Vérifie les champs obligatoires.";
    setCreated({ ...data.listing, audience });
    window.scrollTo({ top: 0 });
    return null;
  }

  const summary = readSummary(parsed ?? {});
  const learned = Object.values(reading?.used ?? {}).some((method) => method !== "sure");
  const reservedGroup = created?.audience.groupId ? groups.find((g) => g.id === created.audience.groupId) : undefined;

  function restart() {
    setLink("");
    setText("");
    setParsed(null);
    setCreated(null);
  }

  return (
    <>
      <SiteHeader />
      <main className="mx-auto max-w-3xl px-4 pb-16 pt-6 sm:px-6">
        <h1 className="title-display text-4xl">{created ? created.audience.visibility === "PUBLIC" ? "C'est en ligne, merci !" : "C'est envoyé à ton groupe !" : "Ajouter un logement"}</h1>

        {status === "loading" && <p className="mt-4 text-ink-muted">Chargement…</p>}

        {status === "unauthenticated" && (
          <div className="mt-6 rounded-xl2 bg-brand-50 p-7 text-ink">
            <p className="text-lg">Tu as repéré un logement sur un autre site ? Connecte-toi pour l'ajouter et le partager à ton groupe.</p>
            <button type="button" onClick={() => signIn("google", { callbackUrl: "/ajouter" })} className="btn-accent mt-5">
              Se connecter avec Google
            </button>
          </div>
        )}

        {status === "authenticated" && created && (
          <div className="mt-6 space-y-6">
            <div className="rounded-xl2 bg-brand-50 p-7 text-ink">
              {reservedGroup ? (
                <>
                  <p className="text-lg">
                    « {created.title} » est dans la sélection de {reservedGroup.name}.{" "}
                    {created.audience.visibility === "GROUP_FIRST" ? "Tout le monde le verra dans 24 h." : "Seul ton groupe le voit."}
                  </p>
                  <p className="mt-2 text-ink-muted">D'ici là, il n'apparaît pas dans la recherche. Tu peux le montrer à tout le monde depuis « Mes annonces ».</p>
                  <Link href={`/groupes/${reservedGroup.id}`} className="btn-accent mt-5">Voir la sélection du groupe</Link>
                </>
              ) : (
                <>
                  <p className="mb-4 text-lg">« {created.title} » est visible par tout le monde. Partage-le à ton groupe :</p>
                  <ShareToGroups listingId={created.id} />
                  <p className="mt-5 text-ink-muted">Dans la recherche, il apparaît selon sa ville, son loyer et son nombre de chambres. « Voir tous les logements » affiche aussi les autres.</p>
                </>
              )}
            </div>
            <div className="flex flex-wrap gap-3">
              <Link href={`/listing/${created.id}`} className="btn-outline">Voir l'annonce</Link>
              <Link href="/mes-annonces" className="btn-outline">Mes annonces</Link>
              <button type="button" onClick={restart} className="btn-outline">En ajouter un autre</button>
            </div>
          </div>
        )}

        {status === "authenticated" && !created && (
          <>
            <form onSubmit={prefill} className="mt-6 space-y-5 rounded-xl2 bg-brand-50 p-6 text-ink sm:p-7">
              <label className="block font-bold">
                1. Colle le lien de l'annonce
                <input
                  value={link}
                  onChange={(e) => setLink(e.target.value)}
                  required
                  maxLength={2000}
                  placeholder="https://"
                  className="mt-2 min-h-[48px] w-full rounded-2xl border-2 border-brand-200 bg-white px-4 font-normal"
                />
              </label>
              <label className="block font-bold">
                2. Colle le texte de l'annonce
                <span className="block font-normal text-ink-muted">
                  Sur la page de l'annonce, sélectionne tout, copie, puis colle ici. Seules les informations sûres sont remplies, tu complètes le reste.
                </span>
                <textarea
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  rows={5}
                  maxLength={50_000}
                  className="mt-2 w-full rounded-2xl border-2 border-brand-200 bg-white px-4 py-3 font-normal"
                />
              </label>
              {linkError && <p role="alert" className="text-sm font-semibold text-red-700">{linkError}</p>}
              <button type="submit" disabled={filling} className="btn-accent w-full disabled:opacity-60 sm:w-auto">{filling ? "Lecture…" : parsed ? "Remplir à nouveau" : "Remplir le formulaire"}</button>
            </form>

            {parsed && (
              <section ref={formRef} className="mt-10 scroll-mt-24 animate-rise">
                <h2 className="title-display text-2xl">3. Vérifie et publie</h2>
                <div role="status" className="mb-6 mt-3 rounded-2xl border-2 border-brand-200 p-4 dark:border-gray-700">
                  {parsed.source && parsed.source !== "OTHER" && <p>Annonce {SOURCE_LABELS[parsed.source]}</p>}
                  {summary.found.length > 0 && <p><strong>Lu dans l'annonce, à vérifier.</strong> {summary.found.join(", ")}</p>}
                  {summary.missing.length > 0 && <p><strong>À remplir toi-même.</strong> {summary.missing.join(", ")}</p>}
                  {learned && <p>Certaines cases sont remplies grâce aux annonces déjà ajoutées depuis ce site. Vérifie-les bien.</p>}
                </div>
                <ListingForm key={version} suggested={toSuggested(parsed)} submitLabel={audience.visibility === "PUBLIC" ? "Publier le logement" : "Envoyer à mon groupe"} onSubmit={(p) => create(p)}>
                  <VisibilityPicker groups={groups} value={audience} onChange={setAudience} />
                </ListingForm>

                {publishError && <p role="alert" className="mt-4 text-red-600">{publishError}</p>}

                {existing && (
                  <div role="alert" className="mt-6 rounded-xl2 bg-ink p-6 text-white">
                    <p className="text-lg font-bold">
                      {existing.sameLink ? "Ce logement est déjà sur le site" : "Ce logement ressemble à une annonce déjà présente"}
                    </p>
                    <p className="mt-1">« {existing.title} »</p>
                    <div className="mt-4 flex flex-wrap gap-3">
                      <Link href={`/listing/${existing.id}`} target="_blank" className="btn-outline">Voir l'annonce existante</Link>
                      {!existing.sameLink && pending && (
                        <button type="button" onClick={async () => setPublishError(await create(pending, true))} className="btn-outline">C'est un autre logement, publier</button>
                      )}
                    </div>
                    <div className="mt-5 rounded-2xl bg-white p-4 text-ink">
                      <p className="mb-3 font-semibold">Tu peux la partager à ton groupe directement :</p>
                      <ShareToGroups listingId={existing.id} />
                    </div>
                  </div>
                )}
              </section>
            )}
          </>
        )}
      </main>
    </>
  );
}
