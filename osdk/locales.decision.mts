/**
 * DesignDecision for AWAI-4883: where the languages of Mangaka are defined and how a translation is published.
 * The weights are the canonical ones; this file holds only scores and their evidence. Check the total with
 *   node osdk/locales.decision.mts <west-manifest docs/process-cycle/ontology>
 */
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const CRITERIA = ['verified-goal-throughput', 'reversibility', 'canonical-source-alignment', 'impact-containment', 'operational-simplicity', 'cost-performance'] as const;
const OPTIONS: { id: string; title: string; scores: [number, string][] }[] = [
  { id: 'a-ontology-editions', title: 'Languages in osdk/locales.mts; a translation is its own edition row, page set and hash record', scores: [
    [9, 'serial/test/languages.test.mts: editing only osdk/locales.mts changes what the reader offers; three chapters lettered and checked'],
    [9, 'web/schema.sql: one new table; an edition is withdrawn without touching the chapter row'],
    [10, 'osdk/ontology.mts takes the language choices of the publish action from the same definition the composer and the reader import'],
    [9, 'web/test/reader.test.mts: Japanese stays up when the editions cannot be read; chapter rows, hashes and posts are not written'],
    [7, 'one table and one command (serial/src/edition.mts) more to run'],
    [9, 'pictures are reused by hash; no new service, subscription or paid API']] },
  { id: 'b-columns-on-chapter', title: 'English columns on the chapter row, languages listed in the reader', scores: [
    [6, 'works for one language; a second needs a schema change'],
    [4, 'web/schema.sql: published chapter rows would be rewritten'],
    [3, 'a second hard-coded list of languages in web/src'],
    [3, 'a fault in the English data would sit in the row the Japanese page is read from'],
    [8, 'no new table'],
    [9, 'pictures are reused']] },
  { id: 'c-overlay-in-browser', title: 'Keep the Japanese pages and lay translated text over them in the browser', scores: [
    [3, 'the Japanese balloons stay visible or have to be painted over; the page check cannot measure what a phone draws'],
    [9, 'no new picture files'],
    [6, 'the words could still come from the ontology'],
    [7, 'reader code only'],
    [4, 'text fitting on every screen size'],
    [8, 'no page storage']] },
];
export const LOCALES_DECISION = {
  decisionId: 'awai-4883.mangaka-languages', scope: 'codex:AWAI-4883', criteriaSetId: 'design-default@2026-12-18.2', chosen: 'a-ontology-editions',
  question: 'Where are the languages of Itonami Mangaka defined, and how is a translated chapter published?',
  options: OPTIONS.map(({ id, title }) => ({ id, title, gate: { features: { physicalPresence: false, legalOrContract: false, realMoney: false, thirdPartyImpact: false } } })),
  scores: OPTIONS.flatMap((o) => o.scores.map(([score, evidence], i) => ({ optionId: o.id, criterionId: CRITERIA[i]!, score, evidence: [evidence] }))),
  hold: false, observedAt: '2026-12-30T09:30:00Z', secretsLogged: false, mutatesPort8788: false,
};
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const { evaluateDesignDecision } = await import(pathToFileURL(join(resolve(process.argv[2]!), 'design-decision-policy.mts')).href), { chosen, ...input } = LOCALES_DECISION;
  const r = evaluateDesignDecision(input, new Date(Date.parse(input.observedAt) + 60_000));
  console.log(JSON.stringify(r, null, 1)); process.exitCode = r.outcome === 'agent-executes' && JSON.stringify(r).includes(chosen) ? 0 : 1;
}
