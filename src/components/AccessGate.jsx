import { useCallback, useState } from 'react';
import App from '../App';
import SignInScreen from './SignInScreen';
import { isUnlocked, rememberUnlocked } from '../utils/access';

/** Shows the sign-in page first. Locking only hides the app, so a finished report is still there after unlocking. */
export default function AccessGate() {
  const [unlocked, setUnlocked] = useState(isUnlocked);
  const [opened, setOpened] = useState(unlocked);

  const unlock = useCallback(() => {
    rememberUnlocked(true);
    setOpened(true);
    setUnlocked(true);
  }, []);

  const lock = useCallback(() => {
    rememberUnlocked(false);
    setUnlocked(false);
  }, []);

  return (
    <>
      {opened && (
        <div hidden={!unlocked}>
          <App onLock={lock} />
        </div>
      )}
      <SignInScreen locked={!unlocked} onUnlock={unlock} />
    </>
  );
}
