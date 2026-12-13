import { HydrationScript, type JSX } from '@solidjs/web'
import appleTouchIcon from './icons/apple-touch-icon.png?no-inline'
import favicon from './icons/favicon.svg?no-inline'

/** The plugin's default document, with the site's icons. */
export default function Document(props: { children?: JSX.Element }) {
  return (
    <html lang="en">
      <head>
        <meta charset="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <link rel="icon" href={favicon} type="image/svg+xml" />
        <link rel="apple-touch-icon" href={appleTouchIcon} />
        <HydrationScript />
      </head>
      <body>{props.children}</body>
    </html>
  )
}
