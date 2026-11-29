import React, {useState} from 'react';
import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {FormLayout} from '@astryxdesign/core/FormLayout';
import {HStack} from '@astryxdesign/core/HStack';
import {VStack} from '@astryxdesign/core/VStack';
import {Text} from '@astryxdesign/core/Text';
import {TextInput} from '@astryxdesign/core/TextInput';
import ButtonGallery from './ButtonGallery';

const styles = stylex.create({
  canvas: {width: '100%', alignItems: 'center', backgroundColor: 'var(--color-background-body)', paddingBottom: 32},
  nav: {width: '100%', maxWidth: 920, padding: 20},
  brand: {color: 'var(--color-text-primary)', fontSize: 24, lineHeight: '32px', fontWeight: '600', letterSpacing: -1},
  body: {width: '100%', maxWidth: 448, padding: 16},
  card: {padding: 24, backgroundColor: 'var(--color-background-surface)', borderRadius: 20,
    borderColor: 'var(--color-border)', borderStyle: 'solid', borderWidth: 1},
  title: {fontSize: 32, lineHeight: '40px', fontWeight: '600', letterSpacing: -1, color: 'var(--color-text-primary)'},
});
const seedEmail = 'demo@example.com';
const seedPassword = 'AstryxDemo8';
const titles = {
  login: 'Sign in', register: 'Create account', forgot: 'Forgot password?',
  inbox: 'Demo recovery email', reset: 'Set a new password', signedIn: 'Signed in',
};

export default function AccountDemo({onOpenScheduler}) {
  const [accounts] = useState(() => new Map([[seedEmail, seedPassword]]));
  const [screen, setScreen] = useState('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [accountError, setAccountError] = useState(null);
  const address = email.trim().toLowerCase();
  const login = screen === 'login';
  const register = screen === 'register';
  const reset = screen === 'reset';
  const form = login || register || reset || screen === 'forgot';

  const errors = {};
  if (!reset && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)) {
    errors.email = address ? 'Enter a valid email address.' : 'Enter your email address.';
  }
  if (login && !password) errors.password = 'Enter your password.';
  if (register || reset) {
    if (password.length < 8) errors.password = 'Use at least 8 characters.';
    if (!confirm) errors.confirm = 'Confirm your password.';
    else if (password !== confirm) errors.confirm = 'Your passwords don’t match.';
  }
  function status(field) {
    const message = (submitted && errors[field]) || (accountError?.field === field && accountError.message);
    return message ? {type: 'error', message} : undefined;
  }
  function go(next) {
    setSubmitted(false);
    setAccountError(null);
    setPassword('');
    setConfirm('');
    setScreen(next);
  }
  function submit(event) {
    event.preventDefault();
    setSubmitted(true);
    if (Object.keys(errors).length) return;
    if (login && accounts.get(address) !== password) {
      setAccountError({field: 'password', message: 'Incorrect email or password.'});
    } else if (screen === 'forgot' && !accounts.has(address)) {
      setAccountError({field: 'email', message: 'No demo account uses this email address.'});
    } else if (register && accounts.has(address)) {
      setAccountError({field: 'email', message: 'An account already uses this email address.'});
    } else {
      if (register || reset) accounts.set(address, password);
      go(reset ? 'login' : screen === 'forgot' ? 'inbox' : 'signedIn');
    }
  }
  return <VStack xstyle={styles.canvas}>
    <HStack hAlign="between" vAlign="center" xstyle={styles.nav}>
      <Text xstyle={styles.brand}>Astryx</Text>
      {onOpenScheduler && <Button variant="ghost" label="Reports" onClick={onOpenScheduler}/>}
      <Button variant="ghost" label={screen === 'gallery' ? 'Account' : 'Button Gallery'}
        onClick={() => go(screen === 'gallery' ? 'login' : 'gallery')}/>
    </HStack>
    {screen === 'gallery' ? <ButtonGallery/> :
      <VStack xstyle={styles.body} gap={3}>
        <VStack xstyle={styles.card} gap={5}>
          <VStack gap={2}>
            <Text as="h1" xstyle={styles.title}>{titles[screen]}</Text>
            {screen === 'forgot' && <Text>Enter the email address you used to sign up.</Text>}
            {(reset || screen === 'signedIn') && <Text color="secondary">{address}</Text>}
            {screen === 'inbox' && <Text>Your demo reset link for {address} is ready.</Text>}
          </VStack>
          {form && <form noValidate onSubmit={submit}>
            <FormLayout defaultOptionality="required">
              {!reset && <TextInput label="Email" type="email" value={email} status={status('email')}
                onChange={value => {setEmail(value); setAccountError(null);}}
                placeholder="you@example.com" autoCapitalize="none" hasAutoCorrect={false}
                autoComplete="off" enterKeyHint={screen === 'forgot' ? 'go' : 'next'}/>}
              {(login || register || reset) && <TextInput label={reset ? 'New password' : 'Password'}
                type="password" value={password} status={status('password')}
                onChange={value => {
                  setPassword(value);
                  if (accountError?.field === 'password') setAccountError(null);
                }} autoComplete="off"
                placeholder={login ? 'Enter your password' : 'At least 8 characters'} enterKeyHint={login ? 'go' : 'next'}/>}
              {(register || reset) && <TextInput label="Confirm password" type="password"
                value={confirm} onChange={setConfirm} autoComplete="off" status={status('confirm')} enterKeyHint="go"/>}
              {login && <HStack hAlign="end"><Button label="Forgot password?" variant="ghost"
                onClick={() => go('forgot')}/></HStack>}
              <Button type="submit" size="lg" variant="primary"
                label={login ? 'Sign in' : register ? 'Create account' : reset ? 'Save password' : 'Create demo reset link'}/>
            </FormLayout>
          </form>}
          {login && <Button label="Fill in demo credentials" onClick={() => {
            setEmail(seedEmail); setPassword(accounts.get(seedEmail)); setAccountError(null);
          }}/>}
          {screen === 'signedIn' && <Button label="Sign out" onClick={() => go('login')}/>}
          {screen === 'inbox' && <Button label="Open reset link" variant="primary"
            onClick={() => go('reset')}/>}
          {screen !== 'signedIn' && <HStack hAlign="center" vAlign="center" wrap="wrap">
            {login && <Text type="supporting">New here?</Text>}
            <Button variant="ghost" label={login ? 'Sign up' : 'Back to sign in'}
              onClick={() => go(login ? 'register' : 'login')}/>
          </HStack>}
        </VStack>
        <Text type="supporting">Use sample credentials. Accounts last only for this demo session.</Text>
      </VStack>}
  </VStack>;
}
