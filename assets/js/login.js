import {
    auth,
    db,
    createUserWithEmailAndPassword,
    signInWithEmailAndPassword,
    updateProfile,
    sendPasswordResetEmail,
    doc,
    setDoc,
    getDoc,
    updateDoc,
    arrayUnion
} from '/assets/js/firebase-config.js';
import { logAction } from '/assets/js/logger.js';

const authCard = document.getElementById('authCard');
const switchButtons = document.querySelectorAll('.switch-btn');

switchButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
        authCard.classList.toggle('register-mode', btn.dataset.target === 'register');
    });
});

function showMessage(formId, message, isError = true) {
    let box = document.querySelector(`#${formId} .form-message`);
    if (!box) {
        box = document.createElement('p');
        box.className = 'form-message';
        document.getElementById(formId).appendChild(box);
    }
    box.textContent = message;
    box.style.color = isError ? '#dc2626' : '#16a34a';
    box.style.fontSize = '0.82rem';
    box.style.marginTop = '10px';
    box.style.textAlign = 'center';
    box.style.fontWeight = '600';
}

function formatPseudo(pseudo) {
    const clean = pseudo.trim().replace(/\s+/g, '-');
    return clean.charAt(0).toUpperCase() + clean.slice(1);
}

// ===== CONNEXION =====
const loginForm = document.getElementById('loginForm');
if (loginForm) {
    loginForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const email = document.getElementById('loginEmail').value.trim();
        const password = document.getElementById('loginPassword').value;

        try {
            const userCredential = await signInWithEmailAndPassword(auth, email, password);
            const user = userCredential.user;
            const pseudo = user.displayName || user.email.split('@')[0];
            const pseudoId = pseudo.toLowerCase();

            await setDoc(doc(db, 'profiles', pseudoId), {
                pseudo: pseudo,
                email: user.email,
                lastLoginAt: new Date().toISOString()
            }, { merge: true });

            await logAction('login', 'Connexion au site');

            showMessage('loginForm', 'Connexion réussie ! Redirection...', false);
            setTimeout(() => {
                window.location.href = `/profile/?user=${encodeURIComponent(formatPseudo(pseudo))}`;
            }, 500);
        } catch (error) {
            console.error(error);
            showMessage('loginForm', 'Email ou mot de passe incorrect.', true);
        }
    });
}

// ===== INSCRIPTION =====
const registerForm = document.getElementById('registerForm');
if (registerForm) {
    registerForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const pseudo = document.getElementById('registerPseudo').value.trim();
        const email = document.getElementById('registerEmail').value.trim();
        const password = document.getElementById('registerPassword').value;
        const confirm = document.getElementById('registerConfirm').value;

        if (password !== confirm) {
            showMessage('registerForm', 'Les mots de passe ne correspondent pas.', true);
            return;
        }

        try {
            const userCredential = await createUserWithEmailAndPassword(auth, email, password);
            await updateProfile(userCredential.user, { displayName: pseudo });

            const now = new Date().toISOString();
            const pseudoId = pseudo.toLowerCase();

            const urlParams = new URLSearchParams(window.location.search);
            const refCode = (urlParams.get('ref') || '').trim().toLowerCase();

            await setDoc(doc(db, 'profiles', pseudoId), {
                pseudo: pseudo,
                email: email,
                description: '',
                createdAt: now,
                lastLoginAt: now,
                private: false,
                disabled: false,
                skins: [],
                activeSkin: null,
                referredBy: refCode || null,
                referralCode: pseudoId,
                referralCount: 0,
                referralRewards: 0,
                referralUsers: []
            }, { merge: true });

            if (refCode && refCode !== pseudoId) {
                try {
                    const refSnap = await getDoc(doc(db, 'profiles', refCode));
                    if (refSnap.exists()) {
                        const refData = refSnap.data();
                        await updateDoc(doc(db, 'profiles', refCode), {
                            referralCount: (refData.referralCount || 0) + 1,
                            referralRewards: (refData.referralRewards || 0) + 1,
                            referralUsers: arrayUnion({
                                pseudo: pseudo,
                                joinedAt: now
                            })
                        });
                    }
                } catch (refErr) {
                    console.warn('Erreur parrainage:', refErr);
                }
            }

            showMessage('registerForm', 'Compte créé ! Redirection...', false);
            setTimeout(() => {
                window.location.href = `/profile/?user=${encodeURIComponent(formatPseudo(pseudo))}`;
            }, 500);
        } catch (error) {
            console.error(error);
            let msg = 'Erreur lors de l’inscription.';
            if (error.code === 'auth/email-already-in-use') msg = 'Cet email est déjà utilisé.';
            if (error.code === 'auth/invalid-email') msg = 'Adresse email invalide.';
            if (error.code === 'auth/weak-password') msg = 'Mot de passe trop faible (min. 6 caractères).';
            showMessage('registerForm', msg, true);
        }
    });
}

// ===== MOT DE PASSE OUBLIÉ =====
const forgotLink = document.querySelector('.forgot-link');
if (forgotLink) {
    forgotLink.addEventListener('click', async (e) => {
        e.preventDefault();
        const email = prompt('Entre ton adresse e-mail :');
        if (!email) return;
        try {
            await sendPasswordResetEmail(auth, email.trim());
            alert('Email de réinitialisation envoyé.');
        } catch {
            alert('Impossible d’envoyer l’email.');
        }
    });
}
