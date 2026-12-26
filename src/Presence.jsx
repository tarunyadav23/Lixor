
import { useEffect } from "react";
import {
  getDatabase,
  ref,
  push,
  onValue,
  onDisconnect,
  set,
  update,
  serverTimestamp,
} from "firebase/database";

import app, { auth, isAdminIdentity } from "./firebase";
import config from "./customer-config.json";

let stopCurrentPresence = null;

export async function stopPresenceBeforeLogout() {
  if (stopCurrentPresence) {
    await stopCurrentPresence();
  }
}

export default function Presence({ user }) {
  const uid = user?.uid;

  useEffect(() => {
    if (!uid || isAdminIdentity(user) || !config.databaseURL) {
      return;
    }

    const db = getDatabase(app, config.databaseURL);
    const root = ref(db, `presence/${uid}`);
    const session = push(ref(db, `presence/${uid}/sessions`));
    const last = ref(db, `presence/${uid}/lastActive`);

    let active = true;
    let connected = false;
    let pending = Promise.resolve();

    const reportError = (error) => {
      console.warn("Presence operation failed:", error.code);
    };

    const beat = () => {
      if (active && connected) {
        pending = pending.catch(reportError).then(() => {
          if (active && connected) {
            return set(session, serverTimestamp());
          }
        });
        pending.catch(reportError);
      }
    };

    const unsubscribe = onValue(
      ref(db, ".info/connected"),
      (snapshot) => {
        connected = snapshot.val() === true;

        if (!active || !connected) return;

        pending = pending.catch(reportError).then(async () => {
          if (!active || !connected) return;

          await onDisconnect(session).remove();
          await onDisconnect(last).set(serverTimestamp());

          if (active && connected) {
            await set(session, serverTimestamp());
          }
        });

        pending.catch(reportError);
      },
      reportError
    );

    const timer = setInterval(beat, 60000);

    let stopping = null;

    const stop = () => {
      if (stopping) return stopping;

      active = false;
      clearInterval(timer);
      unsubscribe();

      stopping = (async () => {
        if (auth.currentUser?.uid !== uid) return;

        const cleanup = async () => {
          await pending.catch(reportError);

          await update(root, {
            [`sessions/${session.key}`]: null,
            lastActive: serverTimestamp(),
          });

          await Promise.all([
            onDisconnect(session).cancel(),
            onDisconnect(last).cancel(),
          ]);
        };

        let timeout;

        try {
          await Promise.race([
            cleanup(),
            new Promise((_, reject) => {
              timeout = setTimeout(
                () => reject(new Error("Presence cleanup timed out")),
                3000
              );
            }),
          ]);
        } catch (error) {
          reportError(error);
        } finally {
          clearTimeout(timeout);
        }
      })();

      return stopping;
    };

    stopCurrentPresence = stop;

    return () => {
      if (stopCurrentPresence === stop) {
        stopCurrentPresence = null;
      }

      void stop();
    };
  }, [uid]);

  return null;
}
