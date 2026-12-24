import { useEffect, useMemo, useState } from 'react'
import { currentSkill, type Session } from '../core/diagnosis'
import { chainTo, firstTile, waveFrom, type Whole } from '../core/domino'
import { DOMINO, goalPath, navigate, SELF } from '../core/navigation'
import wavePicture from '../assets/domino.webp'
import { dataset, startGoals } from '../data/dataset'
import { loadWhole } from '../data/wholeGraph'
import { subjects, topicsCount, tr, ui } from '../i18n'
import { graph, skillOf, useApp } from '../store'
import { CheckPanel } from './CheckPanel'
import { DominoStage } from './DominoStage'
import { useFocusOn, useT } from './hooks'
import { AlsoNeeds, SubjectTag } from './Subject'

const weight = (id: string) => skillOf(id).dependents ?? 0
const nothing: { topic: number; right: boolean }[] = []

/** What does not work? The topic may be from another subject, the questions stay in maths. */
function Choice() {
  const t = useT()
  const playDomino = useApp((s) => s.playDomino)
  const heading = useFocusOn('choice')
  return (
    <section className="panel choice">
      <h2 ref={heading} tabIndex={-1}>{t(ui.pickTitle)}</h2>
      <p className="muted">{t(ui.mathOnly)}</p>
      <div className="options">
        {startGoals.map((id, i) => (
          <button key={id} style={{ '--i': i } as React.CSSProperties} onClick={(e) => { if (e.detail < 2) playDomino(id) }}>
            <strong>{t(skillOf(id).title)}</strong><SubjectTag id={id} />
          </button>
        ))}
      </div>
    </section>
  )
}

function Result({ session, whole, root, target, onReplay }: { session: Session; whole: Whole | null; root: number | null; target: number | null; onReplay(): void }) {
  const t = useT()
  const { lang, studentId } = useApp()
  const { id, holds } = firstTile(graph, session, weight)
  const heading = useFocusOn(id)
  const { title, grade } = skillOf(id)
  const wave = useMemo(() => (whole && root !== null ? waveFrom(whole, root) : null), [whole, root])

  const bySubject = new Map<string, number>()
  let chain: number[] = []
  if (whole && wave) {
    for (const i of wave.order.slice(1)) bySubject.set(whole.topics[i].subject, (bySubject.get(whole.topics[i].subject) ?? 0) + 1)
    if (target !== null && wave.step.has(target)) chain = chainTo(wave, target)
    else {
      // One example of a way into another subject: the nearest topic of the one the wave touches most.
      const own = whole.topics[root!].subject
      const [touched] = [...bySubject].filter(([subject]) => subject !== own).sort((a, b) => b[1] - a[1])
      const other = touched && wave.order.find((i) => whole.topics[i].subject === touched[0])
      if (other !== undefined) chain = chainTo(wave, other)
    }
  }
  const most = Math.max(1, ...bySubject.values())
  const way = chain.length > 0 && whole && <>
    <h3>{target !== null ? t(ui.chainToGoal) : `${t(ui.chainTitle)}: ${t(subjects[whole.topics[chain.at(-1)!].subject].name).toLowerCase()}`}</h3>
    <ol className="way">
      {chain.map((i) => <li key={i}><strong>{tr(whole.topics[i].title, lang)}</strong><small>{whole.topics[i].grade}{t(ui.grade)}</small></li>)}
    </ol>
  </>

  return (
    <section className="panel domino-result">
      <h2 ref={heading} tabIndex={-1}>{t(holds ? ui.support : ui.firstTile)}</h2>
      <div className="tile-card"><h3>{t(title)}</h3><p>{grade}{t(ui.grade)}</p></div>
      <p>{t(ui.reliesOnIt)} <strong className="big">{topicsCount(weight(id), lang)}</strong></p>
      <p className="muted">{t(!holds ? ui.firstTileText : target !== null ? ui.noGapsInMath : ui.supportText)}</p>
      {target !== null && way}
      <button className="primary" onClick={() => navigate(goalPath(studentId, session.goalId))}>{t(ui.startFrom)}</button>
      <AlsoNeeds goalId={session.goalId} />
      {whole && wave && <>
        <ul className="by-subject" aria-label={t(ui.bySubject)}>
          {[...bySubject].sort((a, b) => b[1] - a[1]).map(([subject, n]) => (
            <li key={subject} style={{ '--part': n / most, '--hue': subjects[subject].color } as React.CSSProperties}><span>{t(subjects[subject].name)}</span><i /><b>{n}</b></li>
          ))}
        </ul>
        {target === null && way}
        <p className="hint">{t(ui.mathOnly)}</p>
        <p className="hint">{t(ui.waveTrust).replace('{links}', String(wave.links)).replace('{approved}', String(wave.approved))}</p>
        <button onClick={onReplay}>{t(ui.replay)}</button>
      </>}
      {studentId === SELF && <button className="ghost" onClick={() => navigate(DOMINO)}>{t(ui.passAgain)}</button>}
    </section>
  )
}

/** A topic to start from, a short check, and then the whole graph shows what relies on the first step. */
export function DominoView({ session }: { session: Session | null }) {
  const [whole, setWhole] = useState<Whole | null>(null)
  const [run, setRun] = useState(0)
  useEffect(() => {
    let here = true
    // Without the graph the check and its result still work, only the stage stays dark.
    loadWhole().then((w) => { if (here) setWhole(w) }, () => {})
    return () => { here = false }
  }, [])
  const places = useMemo(() => new Map(whole?.topics.map((t, i) => [t.id, i])), [whole])
  const placeOf = (id: string) => places.get(`${skillOf(id).subject ?? 'math'}/${id}`) ?? null
  const asking = session && currentSkill(session)
  const root = !session || asking ? null : placeOf(firstTile(graph, session, weight).id)
  /** The topic of another subject the check started from. */
  const target = session && skillOf(session.goalId).subject ? placeOf(session.goalId) : null
  const answered = useMemo(() => session?.asked.flatMap((id) => {
    const topic = places.get(`math/${id}`)
    return topic === undefined ? [] : [{ topic, right: session.statuses[id] === 'answered' }]
  }) ?? nothing, [session, places])

  return (
    <main className="work domino">
      {whole ? <DominoStage run={run} whole={whole} asking={asking ? placeOf(asking) : null} answered={answered} root={root} target={target} /> : <div className="night" />}
      <aside className={asking || !session ? 'side' : 'side done'}>
        {!session ? <Choice /> : asking ? <CheckPanel session={session} skillId={asking} />
          : <Result session={session} whole={whole} root={root} target={target} onReplay={() => { setRun(run + 1); scrollTo({ top: 0 }) }} />}
      </aside>
    </main>
  )
}

/** The way in from the home page. */
export function DominoEntry() {
  const t = useT()
  const example = dataset.skills.find((s) => s.id === 'g6-add-rational-numbers')!
  return (
    <section className="domino-entry">
      <div>
        <h2>{t(ui.dominoHook).replace('{grade}', String(example.grade)).replace('{n}', String(example.dependents))}</h2>
        <p>{t(ui.dominoIntro)}</p>
        <button onClick={() => navigate(DOMINO)}>{t(ui.dominoStart)}</button>
      </div>
      <img src={wavePicture} width="1000" height="702" alt="" />
    </section>
  )
}
