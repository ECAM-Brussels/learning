import { Boundary, CourseSkillMap, SkillsBySession } from '@learning/components'
import { getMyMastery } from '@learning/core'
import { createMemo } from 'solid-js'
import { pageEntry, paths } from '../../../router'
import { course } from './_sessions'

type Session = (typeof course.sessions)[number]
const href = (session: Session) => paths.MN1M[session]()

export function CourseMap() {
  const mastery = createMemo(() => getMyMastery('/MN1M'), { name: 'course-map-mastery' })
  return (
    <Boundary>
      <CourseSkillMap
        course={course}
        expanded={['numerical/differentiation']}
        mastery={mastery()}
        href={href}
        skillHref={(id) => paths.skills(id)()}
      />
    </Boundary>
  )
}

export function Sessions() {
  const mastery = createMemo(() => getMyMastery('/MN1M'), { name: 'sessions-mastery' })
  return (
    <Boundary>
      <SkillsBySession
        course={course}
        mastery={mastery()}
        href={href}
        title={(session) => pageEntry(href(session))?.title ?? session}
      />
    </Boundary>
  )
}
