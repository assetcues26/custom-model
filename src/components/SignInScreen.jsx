import { useLayoutEffect, useRef } from 'react';
import logo from '../assets/assetcues-wordmark.png';
import { createSignin } from '../signin/signin';
import '../signin/signin.css';
import { passwordIsSet, verifyPassword } from '../utils/access';

const NOT_SET = 'No password has been set yet. Run "npm run set-password" in the project folder.';

/**
 * The animated sign-in screen (src/signin) as a component. It draws itself over the page.
 * Keep it mounted: after the right password it calls onUnlock, then fades away on its own.
 */
export default function SignInScreen({ locked, onUnlock }) {
  const screenRef = useRef(null);
  const onUnlockRef = useRef(onUnlock);
  onUnlockRef.current = onUnlock;

  useLayoutEffect(() => {
    const screen = createSignin({
      logoSrc: logo,
      logoAlt: 'AssetCues',
      heading: 'Welcome back',
      tagline: 'AssetCues Vision Analysis',
      title: 'Sign in',
      subtitle: 'Enter the access password to use Vision Analysis.',
      buttonLabel: 'Unlock',
      notice: passwordIsSet ? '' : NOT_SET,
      verify: async (password) => {
        if (!passwordIsSet) throw new Error(NOT_SET);
        return verifyPassword(password);
      },
      onUnlock: () => onUnlockRef.current(),
    });
    screenRef.current = screen;
    return () => screen.destroy();
  }, []);

  useLayoutEffect(() => {
    if (locked) screenRef.current.open();
  }, [locked]);

  return null;
}
