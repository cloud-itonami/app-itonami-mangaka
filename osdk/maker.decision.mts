/**
 * DesignDecision for AWAI-4783: who makes chapter 5 and later, so that the series does not depend on someone starting it.
 * The weights are the canonical ones; this file holds only scores and their evidence. Check the total with
 *   node osdk/maker.decision.mts <west-manifest docs/process-cycle/ontology>
 */
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const CRITERIA = ['verified-goal-throughput', 'reversibility', 'canonical-source-alignment', 'impact-containment', 'operational-simplicity', 'cost-performance'] as const;
const OPTIONS: { id: string; title: string; scores: [number, string][] }[] = [
  { id: 'a-claude-maker-job', title: 'A scheduled maker on 21mbp: Claude writes and reviews in separate sessions, gad draws, two chapters in stock', scores: [
    [9, 'serial/src/maker.mts: script, pictures, lettering, review and stock without a person; chapter 5 was made with it'],
    [9, 'node install.mts remove unloads the job; the stock and the published chapters stay'],
    [8, 'the script and page rules stay in quality.mts, the languages in osdk/locales.mts'],
    [8, 'the maker cannot publish; it only fills a stock that the existing schedule checks again by hash'],
    [6, 'one more launchd job and a sign-in that can expire'],
    [8, 'the flat subscription already in use; claude.mts stops when anything would be billed on top']] },
  { id: 'b-qwen4-maker-job', title: 'The same job with the self-hosted Qwen4 as writer', scores: [
    [2, 'serial/README.md: earlier trials did not hold together and mixed in English and Chinese'],
    [9, 'same job'],
    [8, 'same rules'],
    [8, 'same limits'],
    [6, 'same parts'],
    [10, 'no cost per chapter']] },
  { id: 'c-agent-session-weekly', title: 'An agent session writes and picks each chapter by hand, as for chapters 1 to 4', scores: [
    [4, 'good chapters, but nothing comes when nobody starts a session, which is the fault to be fixed'],
    [10, 'nothing new to remove'],
    [7, 'scripts in the repository'],
    [9, 'no new job'],
    [7, 'no new parts, but a person or a coordinator has to remember it'],
    [6, 'a whole agent session per chapter']] },
];
export const MAKER_DECISION = {
  decisionId: 'awai-4783.mangaka-maker', scope: 'codex:AWAI-4783', criteriaSetId: 'design-default@2026-12-18.2', chosen: 'a-claude-maker-job',
  question: 'How are chapter 5 and later made in time for the weekly schedule?',
  options: OPTIONS.map(({ id, title }) => ({ id, title, gate: { features: { physicalPresence: false, legalOrContract: false, realMoney: false, thirdPartyImpact: false } } })),
  scores: OPTIONS.flatMap((o) => o.scores.map(([score, evidence], i) => ({ optionId: o.id, criterionId: CRITERIA[i]!, score, evidence: [evidence] }))),
  hold: false, observedAt: '2026-12-30T09:50:00Z', secretsLogged: false, mutatesPort8788: false,
};
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const { evaluateDesignDecision } = await import(pathToFileURL(join(resolve(process.argv[2]!), 'design-decision-policy.mts')).href), { chosen, ...input } = MAKER_DECISION;
  const r = evaluateDesignDecision(input, new Date(Date.parse(input.observedAt) + 60_000));
  console.log(JSON.stringify(r, null, 1)); process.exitCode = r.outcome === 'agent-executes' && r.winner === chosen ? 0 : 1;
}
