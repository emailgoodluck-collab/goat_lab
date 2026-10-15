export function getCurrentAuthUser(auth, readyUser) {
    return auth ? auth.currentUser : readyUser;
}
