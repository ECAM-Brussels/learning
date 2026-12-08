import { Boundary, CourseSkillMap, SkillsBySession } from '@learning/components'
import { getMyMastery } from '@learning/core'
import { createMemo } from 'solid-js'
import { pageEntry, paths } from '../../../router'
import { course } from './_sessions'

type Session = (typeof course.sessions)[number]
const href = (session: Session) => paths.SA4T[session]()

export function CourseMap() {
  const mastery = createMemo(() => getMyMastery('/SA4T'), { name: 'course-map-mastery' })
  return (
    <Boundary>
      <CourseSkillMap
        course={course}
        mastery={mastery()}
        href={href}
        skillHref={(id) => paths.skills(id)()}
      />
    </Boundary>
  )
}

export function Sessions() {
  const mastery = createMemo(() => getMyMastery('/SA4T'), { name: 'sessions-mastery' })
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
