import {
    auth,
    db,
    doc,
    getDoc,
    setDoc,
    collection,
    serverTimestamp
} from '/assets/js/firebase-config.js';

export async function logAction(action, details = '', meta = {}) {
    try {
        const user = auth.currentUser;
        if (!user) return;

        const pseudo = (user.displayName || user.email.split('@')[0]).toLowerCase();
        const profileSnap = await getDoc(doc(db, 'profiles', pseudo));
        const profile = profileSnap.exists() ? profileSnap.data() : {};

        const grades = Array.isArray(profile.grades)
            ? profile.grades
            : (profile.grades ? [profile.grades] : []);

        // Aucun log pour les membres sans grade
        if (!grades.length) return;

        const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
        await setDoc(doc(collection(db, 'logs'), id), {
            action,
            details,
            meta: meta || {},
            userId: user.uid,
            profileId: pseudo,
            pseudo: profile.pseudo || pseudo,
            grades,
            createdAt: new Date().toISOString(),
            createdAtServer: serverTimestamp()
        });
    } catch (err) {
        console.warn('Erreur logAction:', err);
    }
}
