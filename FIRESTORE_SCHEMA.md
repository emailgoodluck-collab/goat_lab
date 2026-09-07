# Firestore Schema: Progression System & User Data

This document defines the complete Firestore data model for user progression, club selection, and forum participation.

## Collections Overview

```
firestore/
├── users/                          # User profiles & progression
│   ├── {uid}/                      # Firebase Auth UID
│   │   ├── starLevel: number       # 1-10 star level
│   │   ├── currentXp: number       # Current XP in radar bar
│   │   ├── xpToNextLevel: number   # XP needed to reach next level
│   │   ├── growthSpeedMultiplier: number  # Compounding boost factor
│   │   ├── totalXpEarned: number   # Lifetime XP total
│   │   ├── totalPostsCount: number # Total posts/contributions
│   │   ├── selectedClub: string    # Current club context
│   │   ├── levelUpHistory: array   # History of level-ups
│   │   ├── displayName: string     # User's display name
│   │   ├── profilePictureUrl: string | null  # Avatar URL
│   │   ├── joinedAt: timestamp     # Account creation date
│   │   ├── lastPostAt: timestamp   # Last forum post date
│   │   ├── lastLevelUpAt: timestamp # Last level-up date
│   │   ├── updatedAt: timestamp    # Last profile update
│   │   └── notifications/          # Subcollection of notifications
│   │       └── {notificationId}/
│   │           ├── type: string
│   │           ├── title: string
│   │           ├── message: string
│   │           ├── level: number
│   │           ├── read: boolean
│   │           └── createdAt: timestamp
│   │
│   └── {uid}/                      # More users...
│
├── forum/                          # Forum messages & discussions
│   ├── {threadId}/                 # Auto-generated document ID
│   │   ├── uid: string             # Author's Firebase UID
│   │   ├── content: string         # Message text
│   │   ├── group: string           # 'global' | 'arsenal' | 'man-city' etc
│   │   ├── earnedXp: number        # XP awarded for this post
│   │   ├── likes: number           # Number of likes
│   │   ├── replies: number         # Number of replies
│   │   ├── createdAt: timestamp    # Post creation time
│   │   ├── updatedAt: timestamp    # Last edited
│   │   ├── deleted: boolean        # Soft delete flag
│   │   └── images: array           # Optional image URLs
│   │       └── url: string
│   │
│   └── {threadId}/                 # More posts...
│
└── leaderboard/                    # (Optional) Cached leaderboard
    ├── weekly/                     # Weekly snapshot
    ├── monthly/                    # Monthly snapshot
    └── alltime/                    # All-time leaderboard
```

---

## `/users/{uid}` Document Schema

### Core Fields

| Field | Type | Description | Example |
|-------|------|-------------|---------|
| `uid` | string | Firebase Authentication UID | `"abc123def456"` |
| `starLevel` | number | User's rank (1-10) | `3` |
| `currentXp` | number | XP progress in current level | `45` |
| `xpToNextLevel` | number | XP needed to advance | `130` |
| `growthSpeedMultiplier` | number | Multiplier for future XP gains (starts at 1.0) | `1.3` |

### Progression Fields

| Field | Type | Description | Example |
|-------|------|-------------|---------|
| `totalXpEarned` | number | Lifetime XP total | `850` |
| `totalPostsCount` | number | Total contributions to forum | `42` |
| `levelUpHistory` | array | Historic level-ups | See below |
| `lastLevelUpAt` | timestamp | When user last leveled up | `2026-08-11T14:30:00Z` |
| `lastPostAt` | timestamp | When user last posted | `2026-08-11T15:22:00Z` |

### Profile Fields

| Field | Type | Description | Example |
|-------|------|-------------|---------|
| `displayName` | string | User's public name | `"Alex Sterling"` |
| `profilePictureUrl` | string \| null | Avatar image URL | `"https://..."` |
| `selectedClub` | string | Active club context | `"arsenal"` or `"global"` |

### Timestamps

| Field | Type | Description |
|-------|------|-------------|
| `joinedAt` | timestamp | Account creation |
| `updatedAt` | timestamp | Last modification |

---

## XP Progression Formula

### Level Scaling

Each level requires 30% more XP than the previous level:

$$\text{XP to Level N} = \text{Base XP to Level 2} \times (1.3)^{N-2}$$

### Example Progression

| Level | XP to Next Level | Base XP per Post | Post Requirement |
|-------|-----------------|------------------|------------------|
| 1 | 100 XP | 10 | ~10 posts |
| 2 | 130 XP | 13 | ~10 posts |
| 3 | 169 XP | 17 | ~10 posts |
| 4 | 220 XP | 22 | ~10 posts |
| 5 | 286 XP | 29 | ~10 posts |
| 6 | 371 XP | 37 | ~10 posts |
| 7 | 483 XP | 48 | ~10 posts |
| 8 | 628 XP | 63 | ~10 posts |
| 9 | 816 XP | 82 | ~10 posts |
| 10 | ∞ | 107 | Max level |

### Growth Speed Multiplier Boosting

Each level-up multiplies the `growthSpeedMultiplier` by 1.3:

- **Level 1-2:** `1.0 × 10 XP = 10 XP` per post
- **Level 2-3:** `1.3 × 10 XP = 13 XP` per post
- **Level 3-4:** `1.69 × 10 XP = 17 XP` per post
- **Level 4-5:** `2.20 × 10 XP = 22 XP` per post
- **Level 10:** `13.79 × 10 XP ≈ 138 XP` per post

---

## `/forum/{threadId}` Document Schema

### Core Fields

| Field | Type | Description | Example |
|-------|------|-------------|---------|
| `uid` | string | Author's Firebase UID | `"abc123def456"` |
| `content` | string | Message text | `"Amazing lineup for GW1!"` |
| `group` | string | Community context | `"global"` or `"arsenal"` |
| `earnedXp` | number | XP awarded for this post | `10` |

### Engagement Fields

| Field | Type | Description | Example |
|-------|------|-------------|---------|
| `likes` | number | Like count | `3` |
| `replies` | number | Reply count | `2` |
| `images` | array[string] | Image URLs | `["https://..."]` |

### Metadata Fields

| Field | Type | Description | Example |
|-------|------|-------------|---------|
| `createdAt` | timestamp | Post creation time | `2026-08-11T14:30:00Z` |
| `updatedAt` | timestamp | Last edit time | `2026-08-11T14:35:00Z` |
| `deleted` | boolean | Soft-delete flag | `false` |

---

## `/users/{uid}/notifications` Subcollection

When a user levels up, a notification is created:

| Field | Type | Description |
|-------|------|-------------|
| `type` | string | `"level_up"`, `"new_reply"`, etc |
| `title` | string | Notification title |
| `message` | string | Notification message |
| `level` | number | (For level-up) The new level reached |
| `read` | boolean | Whether user has read it |
| `createdAt` | timestamp | Creation time |

---

## Firestore Security Rules

## Financial ledger model

Authoritative financial values are integer minor units. Clients may read their own wallet
and withdrawal status, but only the backend may create or mutate financial records.

### `/users/{uid}/wallets/primary`

| Field | Type | Meaning |
|---|---|---|
| `availableEarningsMinor` | integer | Earned funds currently eligible for withdrawal or wagering |
| `lockedEarningsMinor` | integer | Earned funds locked by a campaign or contest |
| `escrowedWagersMinor` | integer | Wager commitments held outside available earnings |
| `pendingWithdrawalMinor` | integer | Funds reserved by withdrawal requests awaiting payout |
| `paidOutMinor` | integer | Lifetime confirmed payouts |
| `updatedAt` | timestamp/string | Last backend mutation |

Withdrawal reservation atomically decreases `availableEarningsMinor` and increases
`pendingWithdrawalMinor`. Rejection reverses that reservation. Blockchain confirmation
decreases `pendingWithdrawalMinor` and increases `paidOutMinor`.

### `/withdrawal_requests/{requestId}`

Requests use the state sequence `REQUESTED -> APPROVED -> PAYOUT_SUBMITTED -> CONFIRMED`.
Rejection is terminal from `REQUESTED` or `UNDER_REVIEW`. Every transition must include
the reviewer/operator identity, timestamps, and an external transaction hash when confirmed.
The minimum withdrawal is 500 minor units (for a USD-denominated product, $5.00).

### Escrow invariants

Wager funds move from `availableEarningsMinor` to `escrowedWagersMinor` in a transaction.
They are never simultaneously withdrawable. Settlement is idempotent and must reference
a verified contest result or truth-registry event before distributing, refunding, or
disputing the escrow.

```javascript
rules_version = '2';

service cloud.firestore {
  match /databases/{database}/documents {

    // Users can only read/write their own profile
    match /users/{uid} {
      allow read: if request.auth.uid == uid;
      allow update: if request.auth.uid == uid
        && !request.resource.data.keys().hasAny(['starLevel', 'currentXp', 'xpToNextLevel', 'growthSpeedMultiplier', 'totalXpEarned', 'totalPostsCount'])
        && request.resource.data.keys().hasOnly(['displayName', 'profilePictureUrl', 'selectedClub', 'updatedAt']);

      // Notifications subcollection
      match /notifications/{notificationId} {
        allow read: if request.auth.uid == uid;
      }
    }

    // Forum posts - everyone can read, authenticated users can create
    match /forum/{threadId} {
      allow read: if request.auth != null;
      allow create: if request.auth != null
        && request.resource.data.uid == request.auth.uid
        && request.resource.data.keys().hasOnly(['uid', 'content', 'group', 'likes', 'replies', 'images', 'createdAt', 'updatedAt', 'deleted']);
      allow update: if request.auth.uid == resource.data.uid
        && !request.resource.data.keys().hasAny(['uid', 'earnedXp', 'createdAt'])
        && request.resource.data.keys().hasOnly(['content', 'likes', 'replies', 'images', 'updatedAt', 'deleted']);
      allow delete: if request.auth.uid == resource.data.uid;
    }
  }
}
```

---

## Data Creation Flow (Cloud Functions)

```
1. User creates forum post
   ↓
2. Firestore document created at /forum/{threadId}
   ↓
3. Cloud Function: awardXpOnForumPost triggers
   ↓
4. Function checks if /users/{uid} exists, creates if needed
   ↓
5. Function calculates: earnedXp = baseXp × growthSpeedMultiplier
   ↓
6. Function adds earnedXp to currentXp
   ↓
7. IF currentXp >= xpToNextLevel:
     - Increment starLevel
     - Reset currentXp to overflow amount
     - Multiply growthSpeedMultiplier by 1.3
     - Create level-up notification
   ↓
8. Function updates /users/{uid} with new state
   ↓
9. Frontend listens to real-time Firestore updates and animates radar bar
```

---

## Club Selection Guide

The `selectedClub` field determines which forum messages a user sees:

### Premier League Clubs (20)

- `"arsenal"`
- `"aston-villa"`
- `"bournemouth"`
- `"brentford"`
- `"brighton"`
- `"chelsea"`
- `"crystal-palace"`
- `"everton"`
- `"fulham"`
- `"ipswich"`
- `"leicester"`
- `"liverpool"`
- `"man-city"`
- `"man-united"`
- `"newcastle"`
- `"nottingham"`
- `"southampton"`
- `"spurs"`
- `"west-ham"`
- `"wolverhampton"`

### Global Channel

- `"global"` — All messages (not club-specific)

### Query Example (Firestore)

```javascript
// Get all messages for a user's selected club
db.collection('forum')
  .where('group', '==', userSelectedClub)
  .orderBy('createdAt', 'desc')
  .limit(50)
```

---

## Example Documents

### Example User (Level 3)

```json
{
  "uid": "abc123def456",
  "starLevel": 3,
  "currentXp": 45,
  "xpToNextLevel": 169,
  "growthSpeedMultiplier": 1.69,
  "totalXpEarned": 275,
  "totalPostsCount": 42,
  "selectedClub": "arsenal",
  "displayName": "Alex Sterling",
  "profilePictureUrl": "https://avatar.com/alex.jpg",
  "joinedAt": "2026-07-01T08:00:00Z",
  "lastPostAt": "2026-08-11T15:22:00Z",
  "lastLevelUpAt": "2026-08-10T12:15:00Z",
  "updatedAt": "2026-08-11T15:22:00Z",
  "levelUpHistory": [
    {
      "level": 2,
      "timestamp": "2026-07-15T10:30:00Z",
      "newMultiplier": 1.3
    },
    {
      "level": 3,
      "timestamp": "2026-08-10T12:15:00Z",
      "newMultiplier": 1.69
    }
  ]
}
```

### Example Forum Post

```json
{
  "uid": "abc123def456",
  "content": "Amazing lineup for GW1! Going with Mount at CAM.",
  "group": "arsenal",
  "earnedXp": 17,
  "likes": 3,
  "replies": 2,
  "images": [],
  "createdAt": "2026-08-11T14:30:00Z",
  "updatedAt": "2026-08-11T14:30:00Z",
  "deleted": false
}
```

---

## Indexing Requirements

Create the following composite indexes for optimal query performance:

| Collection | Fields | Order |
|-----------|--------|-------|
| `users` | `starLevel`, `totalXpEarned` | Descending |
| `forum` | `group`, `createdAt` | Ascending, Descending |
| `forum` | `group`, `likes` | Ascending, Descending |
| `forum` | `uid`, `createdAt` | Ascending, Descending |

### Create Indexes via Firebase Console

1. Go to **Firestore Database** → **Indexes** → **Composite**
2. Click **Create Index**
3. Add the fields from the table above
4. Set sort order and click **Create**

Alternatively, use Firebase CLI:

```bash
firebase firestore:indexes:create user_leaderboard.index.json
```

---

## Migration from Previous Schema

If you're upgrading from a previous version:

```javascript
// Cloud Function to migrate existing users
export const migrateUserProgressionSchema = functions.https.onCall(async (data, context) => {
  const batch = db.batch();
  const users = await db.collection('users').get();

  users.docs.forEach(doc => {
    const userData = doc.data();

    // Only migrate if missing progression fields
    if (!userData.starLevel) {
      batch.update(doc.ref, {
        starLevel: 1,
        currentXp: 0,
        xpToNextLevel: 100,
        growthSpeedMultiplier: 1.0,
        totalXpEarned: 0,
        totalPostsCount: 0,
        selectedClub: 'global',
        levelUpHistory: [],
        updatedAt: admin.firestore.Timestamp.now(),
      });
    }
  });

  await batch.commit();
  return { success: true, migratedCount: users.size };
});
```

---

## Performance Considerations

1. **Real-time Listeners:** Limit to 10-20 concurrent listeners per user
2. **Batch Updates:** Use batch writes for multiple user updates
3. **Query Optimization:** Always filter by `group` in forum queries
4. **Caching:** Consider caching leaderboard snapshots hourly
5. **Storage:** User documents ~1KB each; 100K users = ~100MB

---

## Next Steps

1. Deploy Cloud Functions: `firebase deploy --only functions`
2. Create Firestore Indexes via Firebase Console
3. Integrate React component (see separate file)
4. Test progression flow end-to-end
5. Monitor Cloud Functions logs for errors
