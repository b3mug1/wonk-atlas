import { closerTopics, mapOf, wayOnMap } from '../core/map'
import { dominoPath, navigate } from '../core/navigation'
import { nextStep, route, type Session } from '../core/diagnosis'
import { dataset } from '../data/dataset'
import { ui } from '../i18n'
import { graph, isProposed, planFor, skillOf, useApp } from '../store'
import { useDay, useFocusOn, useT } from './hooks'
import { PlanBox } from './PlanBox'
import { AlsoNeeds, SubjectTag } from './Subject'
import { WayList } from './WayList'

function VideoLink({ skillId }: { skillId: string }) {
  const t = useT()
  const lang = useApp((s) => s.lang)
  const { video } = skillOf(skillId)
  const v = video?.[lang] ?? video?.ru ?? video?.kk
  if (!v) return null
  const other = v.lang === lang ? '' : ` (${t(v.lang === 'ru' ? ui.onlyRu : ui.onlyKk)})`
  return (
    <a className="video" href={v.url} target="_blank" rel="noreferrer" title={v.title}>
      ▶ {t(ui.watch)}{other}<span className="sr-only">: {t(skillOf(skillId).title)}</span>
    </a>
  )
}

/** A short burst for a passed step. */
const Sparks = () => (
  <span className="sparks" aria-hidden="true">
    {Array.from({ length: 12 }, (_, i) => <i key={i} style={{ '--a': `${i * 30}deg` } as React.CSSProperties} />)}
  </span>
)

export function RoutePanel({ session }: { session: Session }) {
  const t = useT()
  const heading = useFocusOn(session.goalId)
  const day = useDay()
  const app = useApp()
  const { selected, studentId, outcome, startRepeat, checkMore, explaining, explain, expanded, showReport } = app
  const { steps, unverified, noGaps } = route(graph, session)
  const wayToGoal = steps.includes(session.goalId) ? steps : [...steps, session.goalId]
  const plan = planFor(app, steps)
  const withSubject = Boolean(skillOf(session.goalId).subject)
  const reached = steps.length === 0 && unverified.length === 0
  const revised = session.repeatAttempts?.some(({ correct }) => correct)
  const closer = outcome?.passed ? closerTopics(graph, session, outcome.skillId) : []
  const evidence = dataset.students.find((s) => s.id === studentId)?.evidence ?? {}

  return (
    <section className="panel">
      <h2 ref={heading} tabIndex={-1}>{t(reached ? (revised ? ui.routeCompleted : ui.noGapsBelow) : ui.routeTitle)}</h2>
      {outcome && (
        <p key={outcome.skillId} className={outcome.passed ? 'outcome' : 'outcome again'} role="status">
          {outcome.passed && <Sparks />}
          {outcome.passed === null ? t(ui.repeatUnanswered) : !outcome.passed ? t(ui.failed) : reached ? t(ui.routeCompletedText) : steps.length === 0 ? t(ui.routeDone)
            : <>
              {t(ui.passed)}{' '}
              {closer.some((id) => id !== steps[0]) && <>{t(ui.closer)}: <strong>{closer.map((id) => t(skillOf(id).title)).join(', ')}</strong>. </>}
              {t(ui.stepsLeft)}: {steps.length}. {t(ui.nextStudyStep)}: {t(skillOf(steps[0]).title)}
            </>}
        </p>
      )}
      {steps.length > 1 && <p className="lead">{t(ui.whatNext)}</p>}
      {noGaps && !outcome && <p className="lead">{t(withSubject ? ui.noGapsBelow : ui.noGaps)}</p>}
      {session.asked.length > 0 && <p className="muted">{t(ui.byShortCheck)}</p>}
      {steps.length > 0 && <PlanBox plan={plan} total={steps.length} />}
      <ol className="steps" aria-label={t(ui.routeTitle)}>
        {steps.map((id, i) => {
          const next = nextStep(graph, wayToGoal, id)
          const { grade, title, material, dependents } = skillOf(id)
          return (
            <li key={id} className={id === selected ? 'selected' : undefined} style={{ '--i': i } as React.CSSProperties}>
              <span className="num" aria-hidden="true">{i + 1}</span>
              <div>
                {i === 0 && <p className="start">{t(ui.startHere)}</p>}
                <h3>{t(title)}</h3>
                {plan && plan.days > 0 && <p className={plan.dates[id] ? 'day' : 'day late'}>{plan.dates[id] ? day(plan.dates[id]) : t(ui.late)}</p>}
                <p className="muted">
                  {withSubject ? <SubjectTag id={id} /> : <>{grade}{t(ui.grade)}</>}. {next ? `${t(ui.neededFor)} «${t(skillOf(next).title)}»` : t(ui.goal)}
                </p>
                {isProposed(id, next) && <p className="ai">{t(ui.proposed)}</p>}
                {evidence[id] && <p className="note"><strong>{t(ui.fromWork)}:</strong> {t(evidence[id])}</p>}
                {i === 0 && <>
                  <p>{t(material)}</p>
                  {!!dependents && <p className="muted">{t(ui.dependents)}: {dependents}</p>}
                </>}
                <VideoLink skillId={id} />
                {i === 0 && steps.length > 1 && <>
                  <button className="ghost why" aria-expanded={explaining} onClick={explain}>{t(ui.whyFirst)}</button>
                  {explaining && <WayList way={wayOnMap(mapOf(graph, dataset.edges, session, expanded), id, session.goalId)} />}
                </>}
                {i === 0 && !!dependents && <button className="ghost why" onClick={() => navigate(dominoPath(studentId, session.goalId))}>{t(ui.showDomino)}</button>}
                {i === 0 && <button className="primary" onClick={startRepeat}>{t(ui.checkMyself)}</button>}
              </div>
            </li>
          )
        })}
      </ol>
      {unverified.length > 0 && <>
        <h3>{t(ui.check)}</h3>
        <p className="muted">{t(ui.unverifiedHint)}</p>
        <ul className="unverified" aria-label={t(ui.check)}>
          {unverified.map((id) => <li key={id}>{t(skillOf(id).title)}</li>)}
        </ul>
        <button onClick={checkMore}>{t(ui.checkMore)}</button>
      </>}
      <AlsoNeeds goalId={session.goalId} />
      <button onClick={() => showReport(true)}>{t(ui.showTeacher)}</button>
    </section>
  )
}
