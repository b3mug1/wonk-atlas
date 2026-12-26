import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { currentSkill, type Session } from '../core/diagnosis'
import { chainTo, firstTile, waveFrom, type Wave, type Whole } from '../core/domino'
import { DOMINO, goalPath, navigate, SELF } from '../core/navigation'
import wavePicture from '../assets/domino.webp'
import { dataset, startGoals } from '../data/dataset'
import { loadWhole } from '../data/wholeGraph'
import { subjects, topicsCount, ui } from '../i18n'
import { graph, skillOf, useApp } from '../store'
import { CheckPanel } from './CheckPanel'
import { DominoStage } from './DominoStage'
import { useFocusOn, useT } from './hooks'
import { AlsoNeeds, Askable, SubjectTag } from './Subject'

const weight = (id: string) => skillOf(id).dependents ?? 0
/** The id of a topic in the whole graph. */
const keyOf = (id: string) => `${skillOf(id).subject ?? 'math'}/${id}`
const nothing: { topic: number; right: boolean }[] = []

/** What does not work? The topic may be from maths, chemistry or physics. */
function Choice() {
  const t = useT()
  const playDomino = useApp((s) => s.playDomino)
  const heading = useFocusOn('choice')
  return (
    <section className="panel choice">
      <h2 ref={heading} tabIndex={-1}>{t(ui.pickTitle)}</h2>
      <Askable className="muted" />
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

function WaveDetails({ whole, wave, target }: { whole: Whole; wave: Wave; target: number | null }) {
  const t = useT()
  const bySubject = new Map<string, number>()
  const [root, ...others] = wave.order
  for (const i of others) bySubject.set(whole.topics[i].subject, (bySubject.get(whole.topics[i].subject) ?? 0) + 1)
  const distribution = [...bySubject].sort((a, b) => b[1] - a[1])
  const most = distribution[0]?.[1] ?? 1
  const reachesGoal = target !== null && target !== root && wave.step.has(target)
  let chain: number[] = []
  if (reachesGoal) chain = chainTo(wave, target)
  else {
    // Show the nearest topic of the other subject most affected by the wave.
    const touched = distribution.find(([subject]) => subject !== whole.topics[root].subject)
    const other = touched && others.find((i) => whole.topics[i].subject === touched[0])
    if (other !== undefined) chain = chainTo(wave, other)
  }
  return <>
    {chain.length > 0 && <>
      <h3>{reachesGoal ? t(ui.chainToGoal) : `${t(ui.chainTitle)}: ${t(subjects[whole.topics[chain.at(-1)!].subject].name).toLowerCase()}`}</h3>
      <ol className="way">
        {chain.map((i, n) => {
          const { title, grade } = whole.topics[i]
          const approved = whole.links.some(([from, to, ok]) => from === chain[n - 1] && to === i && ok)
          return <li key={i}>
            <strong>{t(title)}</strong><small>{grade}{t(ui.grade)}</small>
            {n > 0 && <small className="wave-link">{t(approved ? ui.waveLinkApproved : ui.waveLinkProposed)}</small>}
          </li>
        })}
      </ol>
    </>}
    {distribution.length > 0 ? (
      <ul className="by-subject" aria-label={t(ui.bySubject)}>
        {distribution.map(([subject, n]) => (
          <li key={subject} style={{ '--part': n / most, '--hue': subjects[subject].color } as React.CSSProperties}><span>{t(subjects[subject].name)}</span><i /><b>{n}</b></li>
        ))}
      </ul>
    ) : <p className="muted">{t(ui.waveNoDependents)}</p>}
  </>
}

function Result({ session, wave, onReplay, children }: { session: Session; wave: Wave | null; onReplay?: () => void; children?: ReactNode }) {
  const t = useT()
  const { lang, studentId } = useApp()
  const { id, holds } = firstTile(graph, session, weight)
  const heading = useFocusOn(id)
  // On a phone the answers are below the stage: the result starts with the page back at its top.
  useEffect(() => { scrollTo({ top: 0 }) }, [])
  const { title, grade } = skillOf(id)
  const withSubject = Boolean(skillOf(session.goalId).subject)
  const count = wave ? wave.order.length - 1 : weight(id)
  return (
    <section className="panel domino-result">
      <h2 ref={heading} tabIndex={-1}>{t(holds ? ui.support : ui.firstTile)}</h2>
      <div className="tile-card"><h3>{t(title)}</h3><p>{withSubject ? <SubjectTag id={id} /> : <>{grade}{t(ui.grade)}</>}</p></div>
      <div className="wave-total">
        <p>{t(ui.reliesOnIt)} <strong className="big">{topicsCount(count, lang)}</strong></p>
        <p className="hint">{t(ui.waveScope)}</p>
        {wave && <p className="hint">{t(ui.waveTrust)
          .replace('{links}', String(wave.links))
          .replace('{approved}', String(wave.approved))
          .replace('{proposed}', String(wave.links - wave.approved))}</p>}
      </div>
      {(holds || count > 0) && <p className="muted">{t(!holds ? (count === 1 ? ui.firstTileOne : ui.firstTileText) : withSubject ? ui.noGapsBelow : ui.supportText)}</p>}
      <button className="primary" onClick={() => navigate(goalPath(studentId, session.goalId))}>{t(ui.startFrom)}</button>
      <AlsoNeeds goalId={session.goalId} />
      {children}
      {onReplay && <button onClick={onReplay}>{t(ui.replay)}</button>}
      {studentId === SELF && <button className="ghost" onClick={() => navigate(DOMINO)}>{t(ui.passAgain)}</button>}
    </section>
  )
}

/** A topic to start from, a short check, and then the whole graph shows what relies on the first step. */
export function DominoView({ session }: { session: Session | null }) {
  const t = useT()
  const [whole, setWhole] = useState<Whole | null>(null)
  const [loadFailed, setLoadFailed] = useState(false)
  const [mode, setMode] = useState<'3d' | 'text' | 'unavailable'>('3d')
  const [run, setRun] = useState(0)
  const handleUnavailable = useCallback(() => setMode('unavailable'), [])
  useEffect(() => {
    let here = true
    loadWhole().then((w) => { if (here) setWhole(w) }, () => { if (here) setLoadFailed(true) })
    return () => { here = false }
  }, [])
  const places = useMemo(() => new Map(whole?.topics.map((t, i) => [t.id, i])), [whole])
  const placeOf = (id: string) => places.get(keyOf(id)) ?? null
  const asking = session && currentSkill(session)
  const root = !session || asking ? null : placeOf(firstTile(graph, session, weight).id)
  /** The topic of another subject the check started from. */
  const target = session && skillOf(session.goalId).subject ? placeOf(session.goalId) : null
  const wave = useMemo(() => whole && root !== null ? waveFrom(whole, root) : null, [whole, root])
  const details = whole && wave && <WaveDetails whole={whole} wave={wave} target={target} />
  const show3d = whole && mode === '3d'
  const answered = useMemo(() => session?.asked.flatMap((id) => {
    const topic = places.get(keyOf(id))
    return topic === undefined ? [] : [{ topic, right: session.statuses[id] === 'answered' }]
  }) ?? nothing, [session, places])

  return (
    <main className="work domino">
      <div className="domino-visual">
        {whole && <div className="domino-toolbar">
          <button type="button" onClick={() => setMode(show3d ? 'text' : '3d')}>{t(show3d ? ui.waveTextMode : ui.waveShow3d)}</button>
        </div>}
        {show3d
          ? <DominoStage run={run} whole={whole} asking={asking ? placeOf(asking) : null} answered={answered} root={root} target={target} onUnavailable={handleUnavailable} />
          : <section className="domino-summary" aria-labelledby="domino-summary-title">
            <h2 id="domino-summary-title">{t(ui.waveTextTitle)}</h2>
            {!whole
              ? <p role="status">{t(loadFailed ? ui.waveLoadFailed : ui.waveLoading)}</p>
              : <>
                {mode === 'unavailable' && <p role="status">{t(ui.wave3dUnavailable)}</p>}
                {details || <p>{t(ui.waveTextIntro)}</p>}
              </>}
          </section>}
      </div>
      <aside className={asking || !session ? 'side' : 'side done'}>
        {!session ? <Choice /> : asking ? <CheckPanel session={session} skillId={asking} />
          : <Result session={session} wave={wave} onReplay={show3d && wave ? () => { setRun(run + 1); scrollTo({ top: 0 }) } : undefined}>
            {show3d && details}
          </Result>}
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
