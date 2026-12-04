# Astryx Native Babel Plugin

Use `@subiz/babel-plugin-astryx-native` to share an Astryx screen between a web app and a React Native app. Write JSX with the usual Astryx imports. On iOS and Android, Babel points those imports at the source in your installed copy of `@astryxdesign/core` and translates supported HTML, SVG, and StyleX into native views and styles. The component still runs its upstream React logic.

## Install in your app

From your app’s root directory, install the plugin with npm.

```sh
npm install @subiz/babel-plugin-astryx-native
```

Install it as an application dependency. Babel emits imports from the package’s native runtime, so Metro needs it when bundling the app.

Install `@astryxdesign/core` with its `source` exports (the demo uses `0.7.18`). The plugin expects Babel `^7.29.16`, React 19+, React Native `>=0.83 <1`, `react-native-svg` 15.x, and `@react-native-community/datetimepicker` `^9.2.1`. [Package manifest](plugin/package.json)

## Configure Babel for iOS and Android

This Expo configuration enables the plugin for shared components in `src/shared/` on iOS and Android. If you already have a Babel config, add the native overrides alongside your existing rules.

```js
// babel.config.cjs
module.exports = api => {
  const platform = api.caller(caller => caller?.platform)
  const native = platform === 'ios' || platform === 'android'
  const astryx = '@subiz/babel-plugin-astryx-native'

  return {
    presets: ['babel-preset-expo'],
    overrides: native ? [
      {
        test: './src/shared',
        plugins: [[astryx, {compilePackageSource: true, transformJSX: true}]],
      },
      {
        test: /[/\\]@astryxdesign[/\\]core[/\\]src[/\\]/,
        plugins: [[astryx, {astryxSource: true, domHosts: true, transformJSX: true}]],
      },
      {
        test: /[/\\]@subiz[/\\]babel-plugin-astryx-native[/\\](?:fields|layout)\.jsx$/,
        plugins: [[astryx, {transformJSX: true}]],
      },
    ] : [],
  }
}
```

Set the first rule’s `test` to the directory containing your shared screens and their child components. It resolves Astryx imports to package source and translates JSX in standalone files such as SVG icons. The second rule translates the host elements inside Astryx itself. The third resolves Astryx imports in the plugin’s field and layout helpers.

The default Spinner artwork on native uses React Native's ActivityIndicator with the size and color resolved by Astryx.

## Link navigation on native

Absolute hrefs open through React Native’s `Linking`. For relative hrefs such as `/docs`, `../help`, or `#terms`, pass your app’s navigation function through `RelativeLinkHandler`. The callback receives the href and can resolve it against the current route. Without a handler, tapping a relative link leaves the current screen in place and logs a warning once.

```jsx
import {RelativeLinkHandler} from '@subiz/babel-plugin-astryx-native/runtime'

function App({navigate}) {
  return (
    <RelativeLinkHandler.Provider value={navigate}>
      <SharedScreen />
    </RelativeLinkHandler.Provider>
  )
}
```

## Switch on native

Import `Switch` from `@astryxdesign/core/Switch` as usual. The plugin keeps Astryx’s controlled value, `onChange`, cancellable `changeAction`, optimistic loading, label, description, and status logic. On iOS and Android, React Native’s platform switch handles taps, drags, and animation. Labels and descriptions also toggle the control; disabled and busy controls block changes.

Native switches use platform geometry (`sm` scales the control to 80%) and theme track/thumb colors. The loading spinner appears alongside the control. Browser track/thumb CSS and HTML form submission do not apply on native. As with other upstream HTML refs, the input ref stays unattached. `aria-labelledby` is forwarded to React Native’s Android label association; the `label` prop supplies the accessible name on both platforms, with description, status, and disabled reason in the accessibility hint.

The default source demo includes interactive switches, a hidden label, a disabled setting, validation, and an async save.

## Render an image

Use `<img>` in a shared component such as `src/shared/Logo.jsx`. On iOS and Android, the plugin renders it with `Image` from `expo-image`. Here, `objectFit: 'contain'` keeps the entire logo visible inside a 64 × 64 square.

```jsx
export default function Logo() {
  return (
    <img
      src="https://reactnative.dev/img/tiny_logo.png"
      alt="React Native logo"
      width={64}
      height={64}
      style={{objectFit: 'contain'}}
    />
  )
}
```

## Render a shared screen

Create `src/shared/CounterScreen.jsx` and use the same component imports you would use on the web.

```jsx
import {useState} from 'react'
import * as stylex from '@stylexjs/stylex'
import {Button} from '@astryxdesign/core/Button'
import {VStack} from '@astryxdesign/core/Layout'
import {Text} from '@astryxdesign/core/Text'

const styles = stylex.create({
  panel: {
    padding: 'var(--spacing-4)',
    backgroundColor: 'var(--color-background-surface)',
  },
})

export default function CounterScreen() {
  const [count, setCount] = useState(0)
  return (
    <VStack gap={2} xstyle={styles.panel}>
      <Text>Presses: {count}</Text>
      <Button label="Add one" onClick={() => setCount(count + 1)} />
    </VStack>
  )
}
```

The stack’s `xstyle` uses two Astryx theme variables. With the bundled Neutral theme, `--spacing-4` gives the panel 16 points of padding and `--color-background-surface` changes with the light or dark color scheme.

Render `CounterScreen` from your app entry point or a route. Restart Metro with `npx expo start --clear`, open the screen on iOS or Android, and press **Add one**. The count should increase by one with each press.

## Porting an existing screen

- **Imports.** Use named imports from component subpaths, as in the example. If Babel reports `is not compiled from Astryx source`, check that the importing file matches the first override. If it reports `has no source export`, check that exact subpath in the installed Astryx package’s `exports`.
- **Styles.** The runtime handles `stylex.create`, `stylex.props`, `xstyle`, and supported CSS properties and units. It ships with light and dark Neutral tokens. Check layouts that depend on CSS grid, selectors, or browser measurements on a device.
- **Browser interactions.** Native hosts use React Native events and refs. Call your submit handler from the button’s `onClick` when porting a browser form, and use your native navigator for links between screens.
- **Working examples.** The [source demo](demo/SourceDemo.jsx) shows an expandable metadata list. The [inbox](demo/SupportInbox.tsx) and [demo Babel config](babel.config.cjs) show how to include a larger screen and dependencies that render SVG. To run them from this repository, use `npm ci` followed by `npm start`.
