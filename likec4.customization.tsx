import { defineCustomComponents } from 'likec4/react'
import brandIcon from './assets/M.png'

export default defineCustomComponents(({ wrap }) => ({
  LogoSvg: props => (
    <svg viewBox="0 0 256 256" {...props}>
      <image href={brandIcon} width="256" height="256" preserveAspectRatio="xMidYMid meet" />
    </svg>
  ),
  LogoIconSvg: props => (
    <svg viewBox="0 0 256 256" {...props}>
      <image href={brandIcon} width="256" height="256" preserveAspectRatio="xMidYMid meet" />
    </svg>
  ),
  LikeC4Diagram: wrap(({ Original, ...props }) => {
    const { onNavigateTo, onNodeClick } = props
    if (props.view.id !== 'index' || !onNavigateTo) {
      return <Original {...props} />
    }

    return (
      <Original
        {...props}
        onNodeClick={(node, event) => {
          const target = node.navigateTo
          if (target?.startsWith('subdomain-')) {
            onNavigateTo(target, event)
            return
          }

          onNodeClick?.(node, event)
        }}
      />
    )
  }),
}))
