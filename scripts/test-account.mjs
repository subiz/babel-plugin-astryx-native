import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {mkdir} from 'node:fs/promises';
import {buildWeb, serveWeb} from './web.mjs';

await buildWeb();
await mkdir('artifacts/account', {recursive: true});
const browser = await chromium.launch();
const server = await serveWeb();
try {
  const page = await browser.newPage({viewport: {width: 400, height: 820}, isMobile: true, hasTouch: true});
  const url = 'http://127.0.0.1:' + server.address().port;
  const button = label => page.getByRole('button', {name: label, exact: true}).click();
  const field = label => page.getByLabel(label, {exact: true});
  const heading = label => page.getByRole('heading', {name: label, exact: true}).waitFor();
  async function capture(name) {
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({path: 'artifacts/account/web-' + name + '.png', animations: 'disabled'});
  }
  async function checkError(label, message) {
    const input = field(label);
    assert.equal(await input.getAttribute('aria-invalid'), 'true');
    const ids = (await input.getAttribute('aria-describedby')).split(/\s+/);
    const described = await page.evaluate(ids => ids.map(id => document.getElementById(id)?.textContent), ids);
    assert.ok(described.includes(message));
    const control = input.locator('..');
    assert.equal(await control.getAttribute('data-status'), 'error');
    assert.equal(await control.locator('svg').count(), 1);
    await page.getByText(message, {exact: true}).first().waitFor();
  }

  await page.goto(url);
  await heading('Sign in');
  await capture('login');
  await button('Sign in');
  await checkError('Email', 'Enter your email address.');
  await checkError('Password', 'Enter your password.');
  await capture('login-error');
  await button('Fill in demo credentials');
  assert.equal(await field('Email').getAttribute('aria-invalid'), null);
  await button('Sign in');
  await heading('Signed in');
  await button('Sign out');
  await button('Sign up');
  await capture('register');
  await field('Email').fill('test@example.com');
  await field('Password').fill('AccountTest8');
  await field('Confirm password').fill('different');
  await button('Create account');
  await checkError('Confirm password', 'Your passwords don’t match.');
  await field('Confirm password').fill('AccountTest8');
  await field('Email').fill('demo@example.com');
  await button('Create account');
  await checkError('Email', 'An account already uses this email address.');
  await field('Password').fill('AccountTest9');
  await checkError('Email', 'An account already uses this email address.');
  await field('Password').fill('AccountTest8');
  await field('Email').fill('test@example.com');
  await field('Confirm password').press('Enter');
  await heading('Signed in');
  await button('Sign out');
  await button('Forgot password?');
  await capture('forgot');
  await field('Email').fill('invalid');
  await button('Create demo reset link');
  await checkError('Email', 'Enter a valid email address.');
  await field('Email').fill('test@example.com');
  await button('Create demo reset link');
  await button('Open reset link');
  await field('New password').fill('NewTestPass9');
  await field('Confirm password').fill('NewTestPass9');
  await button('Save password');
  await field('Password').fill('AccountTest8');
  await button('Sign in');
  await checkError('Password', 'Incorrect email or password.');
  await field('Password').fill('NewTestPass9');
  await button('Sign in');
  await heading('Signed in');
  await page.goto(url + '/?demo=gallery');
  assert.equal(await page.getByRole('button').count(), 8);
  console.log('Web: account flows, field errors and gallery passed.');
} finally {
  await browser.close();
  server.close();
}
