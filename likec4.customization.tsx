import { defineCustomComponents } from 'likec4/react'

export default defineCustomComponents(({ wrap }) => ({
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
