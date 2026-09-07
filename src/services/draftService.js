import { collection, getDocs, onSnapshot, orderBy, query } from 'firebase/firestore';
import { getAuth } from 'firebase/auth';
import { getFirebaseDb } from './firebase.js';

const COLLECTION = 'epl_players';

export function listenToDraftPlayers(callback, onError) {
    const db = getFirebaseDb();
    const playersRef = collection(db, COLLECTION);
    const playerQuery = query(playersRef, orderBy('position'), orderBy('price', 'desc'));

    return onSnapshot(
        playerQuery,
        (snapshot) => {
            callback(snapshot.docs.map((entry) => ({
                id: entry.id,
                ...entry.data(),
            })));
        },
        (error) => {
            if (onError) onError(error);
        },
    );
}

export async function getDraftPlayers() {
    const db = getFirebaseDb();
    const playersRef = collection(db, COLLECTION);
    const snapshot = await getDocs(query(playersRef, orderBy('position'), orderBy('price', 'desc')));
    return snapshot.docs.map((entry) => ({ id: entry.id, ...entry.data() }));
}

export async function draftPlayer(playerId, userId) {
    void userId;
    const user = getAuth().currentUser;
    if (!user) throw new Error('Authentication required to draft a player');
    const token = await user.getIdToken();
    const response = await fetch('/api/fantasy/draft', {
        method: 'POST',
        headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({ playerId }),
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) {
        throw new Error(result.error || 'draft_failed');
    }
    return result;
}
