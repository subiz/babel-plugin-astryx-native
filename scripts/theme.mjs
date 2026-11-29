// Resolve the actual theme cascade, including CSS math, media rules and light-dark().
import {chromium} from 'playwright';
import {createRequire} from 'node:module';
import {writeFile} from 'node:fs/promises';

const require = createRequire(import.meta.url);
const browser = await chromium.launch();
try {
  const page = await browser.newPage({viewport: {width: 390, height: 844}, isMobile: true, hasTouch: true});
  await page.setContent('<meta name="viewport" content="width=device-width"><main data-astryx-theme="neutral"><i></i></main>');
  for (const sheet of ['@astryxdesign/core/astryx.css', '@astryxdesign/theme-neutral/theme.css']) {
    await page.addStyleTag({path: require.resolve(sheet)});
  }
  const theme = {};
  for (const scheme of ['light', 'dark']) {
    theme[scheme] = await page.evaluate(scheme => {
      document.documentElement.dataset.theme = scheme;
      const root = document.querySelector('main');
      const probe = document.querySelector('i');
      const css = getComputedStyle(root);
      const tokens = {};
      for (const name of [...css].sort()) {
        let prop;
        if (/^--color-/.test(name)) prop = 'color';
        else if (/^--(?:radius-|spacing-|border-width$|size-element-|font-size-|text-.*-size$)/.test(name)) prop = 'width';
        else if (/^--(?:font-weight-|text-.*-weight$)/.test(name)) prop = 'fontWeight';
        else if (/^--text-.*-leading$/.test(name)) {
          tokens[name] = Number(css.getPropertyValue(name));
          continue;
        } else continue;
        probe.style.display = 'block';
        probe.style[prop] = 'var(' + name + ')';
        const value = getComputedStyle(probe)[prop];
        if (prop === 'color') {
          // Canvas converts CSS Color 4 syntax to sRGB that RN can consume.
          const ctx = document.createElement('canvas').getContext('2d');
          ctx.fillStyle = value;
          ctx.fillRect(0, 0, 1, 1);
          tokens[name] = '#' + Array.from(ctx.getImageData(0, 0, 1, 1).data,
            byte => byte.toString(16).padStart(2, '0')).join('');
        } else tokens[name] = prop === 'width' ? parseFloat(value) : value;
      }
      return tokens;
    }, scheme);
  }
  await writeFile('plugin/neutral.json', JSON.stringify(theme, null, 2) + '\n');
} finally { await browser.close(); }
