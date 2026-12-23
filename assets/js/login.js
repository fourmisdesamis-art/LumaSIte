import {
    auth,
    db,
    createUserWithEmailAndPassword,
    signInWithEmailAndPassword,
    updateProfile,
    sendPasswordResetEmail,
    doc,
    setDoc
} from './firebase-config.js';

const authCard = document.getElementById('authCard');
const switchButtons = document.querySelectorAll('.switch-btn');

switchButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
        const target = btn.dataset.target;
        authCard.classList.toggle('register-mode', target === 'register');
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

function formatPseudoForUrl(pseudo) {
    const clean = pseudo.trim().replace(/\s+/g, '-');
    return clean.charAt(0).toUpperCase() + clean.slice(1);
}

// CONNEXION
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
            const urlPseudo = formatPseudoForUrl(pseudo);

            showMessage('loginForm', 'Connexion réussie ! Redirection...', false);
            setTimeout(() => {
                window.location.href = `/profile/${encodeURIComponent(urlPseudo)}`;
            }, 600);
        } catch (error) {
            console.error(error);
            showMessage('loginForm', 'Email ou mot de passe incorrect.', true);
        }
    });
}

// INSCRIPTION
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

            // Enregistre le profil dans Firestore (doc ID = pseudo minuscule pour recherche facile)
            await setDoc(doc(db, 'profiles', pseudo.toLowerCase()), {
                pseudo: pseudo,
                email: email,
                createdAt: new Date().toISOString()
            });

            const urlPseudo = formatPseudoForUrl(pseudo);
            showMessage('registerForm', 'Compte créé ! Redirection vers ton profil...', false);
            setTimeout(() => {
                window.location.href = `/profile/${encodeURIComponent(urlPseudo)}`;
            }, 600);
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

// MOT DE PASSE OUBLIÉ
const forgotLink = document.querySelector('.forgot-link');
if (forgotLink) {
    forgotLink.addEventListener('click', async (e) => {
        e.preventDefault();
        const email = prompt('Entre ton adresse e-mail :');
        if (!email) return;
        try {
            await sendPasswordResetEmail(auth, email.trim());
            alert('Email de réinitialisation envoyé.');
        } catch (err) {
            alert('Impossible d’envoyer l’email.');
        }
    });
}
