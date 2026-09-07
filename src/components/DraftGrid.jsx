import React, { useEffect, useMemo, useState } from 'react';
import { draftPlayer, listenToDraftPlayers } from '../services/draftService.js';

const POSITION_ORDER = ['GK', 'DEF', 'MID', 'FWD'];

export function DraftGrid({ userId }) {
    const [players, setPlayers] = useState([]);
    const [error, setError] = useState(null);
    const [activePosition, setActivePosition] = useState('ALL');

    useEffect(() => {
        const unsubscribe = listenToDraftPlayers(setPlayers, setError);
        return () => unsubscribe?.();
    }, []);

    const visiblePlayers = useMemo(() => {
        return players
            .filter((player) => activePosition === 'ALL' ? true : String(player.position).toUpperCase() === activePosition)
            .sort((a, b) => POSITION_ORDER.indexOf(String(a.position).toUpperCase()) - POSITION_ORDER.indexOf(String(b.position).toUpperCase()));
    }, [players, activePosition]);

    async function handleDraft(playerId) {
        if (!userId) {
            setError('Sign in required to draft a player.');
            return;
        }
        await draftPlayer(playerId, userId);
    }

    return (
        <section className="draft-grid">
            <div className="draft-grid__filters">
                {['ALL', ...POSITION_ORDER].map((position) => (
                    <button
                        key={position}
                        type="button"
                        className={position === activePosition ? 'is-active' : ''}
                        onClick={() => setActivePosition(position)}
                    >
                        {position}
                    </button>
                ))}
            </div>

            {error ? <div className="draft-grid__error">{error}</div> : null}

            <div className="draft-grid__cards">
                {visiblePlayers.map((player) => (
                    <article key={player.id} className={`draft-card ${player.status === 'DRAFTED' ? 'is-drafted' : ''}`}>
                        <div className="draft-card__top">
                            <strong>{player.name}</strong>
                            <span>{player.position}</span>
                        </div>
                        <div className="draft-card__meta">
                            <span>{player.team}</span>
                            <span>£{Number(player.price ?? 0).toFixed(1)}m</span>
                            <span>{Number(player.points ?? player.totalPoints ?? 0)}</span>
                        </div>
                        <button
                            type="button"
                            disabled={player.status === 'DRAFTED'}
                            onClick={() => handleDraft(player.id)}
                        >
                            {player.status === 'DRAFTED' ? 'Drafted' : 'Draft'}
                        </button>
                    </article>
                ))}
            </div>
        </section>
    );
}
