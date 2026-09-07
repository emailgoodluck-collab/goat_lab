import React, { useEffect, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { DraftGrid } from './components/DraftGrid.jsx';
import { getFirebaseAuth } from './services/firebase.js';

export default function App() {
    const [userId, setUserId] = useState(null);

    useEffect(() => {
        const auth = getFirebaseAuth();
        return onAuthStateChanged(auth, (user) => {
            setUserId(user?.uid || null);
        });
    }, []);

    return (
        <main>
            <DraftGrid userId={userId} />
        </main>
    );
}
