import { CourseSkillMap, SkillsBySession } from '@learning/components'
import { pageEntry, paths } from '../../../router'
import { course } from './_sessions'

type Session = (typeof course.sessions)[number]
const href = (session: Session) => paths.MN1M[session]()

export const CourseMap = () => (
  <CourseSkillMap
    course={course}
    expanded={['numerical/differentiation']}
    href={href}
    skillHref={(id) => paths.skills(id)()}
  />
)

export const Sessions = () => (
  <SkillsBySession
    course={course}
    href={href}
    title={(session) => pageEntry(href(session))?.title ?? session}
  />
)
