export async function settleRedirectResult(auth, getRedirectResult, onError) {
    try {
        await getRedirectResult(auth);
    } catch (error) {
        onError(error);
    }
}
