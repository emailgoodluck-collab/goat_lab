(() => {
    const apiBase = String(window.__FANTASY_API_BASE__ || "/api").replace(/\/+$/, "");
    const section = document.querySelector("#desk");
    const grid = section?.querySelector(".grid");
    if (!section || !grid) return;

    section.querySelector(".section-head h2").textContent = "Live fixtures";
    section.querySelector(".section-head > div > p").textContent =
        "Official Premier League fixture status and live score updates.";
    grid.remove();
    section.querySelector(".empty")?.remove();

    const status = section.querySelector(".section-head > p");
    const board = document.createElement("div");
    board.className = "arena-live-fixtures";
    board.setAttribute("aria-live", "polite");
    board.setAttribute("aria-busy", "true");
    board.textContent = "Loading official fixtures…";
    section.append(board);

    const updateStatus = (text) => {
        status.textContent = `Feed state: ${text}`;
    };

    const addText = (parent, tag, className, text) => {
        const element = document.createElement(tag);
        if (className) element.className = className;
        element.textContent = text;
        parent.append(element);
        return element;
    };

    const renderFixtures = (scores) => {
        board.replaceChildren();
        const fixtures = [...scores.fixtures].sort((left, right) => {
            const stateRank = (fixture) => fixture.started && !fixture.finished ? 0
                : !fixture.started ? 1 : 2;
            return stateRank(left) - stateRank(right)
                || String(left.kickoffTime || "").localeCompare(String(right.kickoffTime || ""));
        });

        if (fixtures.length === 0) {
            addText(board, "p", "arena-live-empty", "No fixtures are scheduled in this gameweek.");
        }

        for (const fixture of fixtures) {
            const card = document.createElement("article");
            card.className = "arena-fixture";
            addText(card, "span", "arena-fixture__status", fixture.status);
            addText(card, "h3", "arena-fixture__teams", `${fixture.homeTeam} vs ${fixture.awayTeam}`);
            const hasScore = Number.isSafeInteger(fixture.homeScore)
                && Number.isSafeInteger(fixture.awayScore);
            addText(
                card,
                "strong",
                "arena-fixture__score",
                hasScore ? `${fixture.homeScore} – ${fixture.awayScore}` : "—",
            );
            const kickoff = fixture.kickoffTime
                ? new Date(fixture.kickoffTime).toLocaleString()
                : "Kickoff time unavailable";
            addText(card, "time", "arena-fixture__kickoff", kickoff);
            board.append(card);
        }

        const fetchedAt = new Date(scores.fetchedAt);
        const stamp = Number.isFinite(fetchedAt.getTime())
            ? fetchedAt.toLocaleTimeString()
            : "time unavailable";
        addText(
            board,
            "p",
            "arena-live-source",
            `${scores.gameweekName} · Source: ${scores.source} · Updated ${stamp}`,
        );
        board.setAttribute("aria-busy", "false");
        updateStatus("connected");
    };

    const refresh = async () => {
        try {
            const response = await fetch(`${apiBase}/arena/live-scores`, {
                headers: { Accept: "application/json" },
                cache: "no-store",
                signal: AbortSignal.timeout(12_000),
            });
            if (!response.ok) throw new Error(`score_feed_http_${response.status}`);
            const payload = await response.json();
            if (!payload.success || !payload.scores || !Array.isArray(payload.scores.fixtures)) {
                throw new Error("score_feed_response_invalid");
            }
            renderFixtures(payload.scores);
        } catch {
            if (board.childElementCount === 0 || board.textContent === "Loading official fixtures…") {
                board.textContent = "Live scores are temporarily unavailable. The official feed will be retried.";
            }
            board.setAttribute("aria-busy", "false");
            updateStatus("temporarily unavailable");
        }
    };

    updateStatus("connecting");
    void refresh();
    window.setInterval(() => void refresh(), 30_000);
})();
