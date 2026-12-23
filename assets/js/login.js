import {
    auth,
    createUserWithEmailAndPassword,
    signInWithEmailAndPassword,
    updateProfile,
    sendPasswordResetEmail
} from './firebase-config.js';

const authCard = document.getElementById('authCard');
const switchButtons = document.querySelectorAll('.switch-btn');

// Slider connexion / inscription
switchButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
        const target = btn.dataset.target;
        if (target === 'register') {
            authCard.classList.add('register-mode');
        } else {
            authCard.classList.remove('register-mode');
        }
    });
});

// Message d'erreur / succès réutilisable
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
            console.log('Connecté :', userCredential.user.email);
            // Redirection après connexion
            window.location.href = '/';
        } catch (error) {
            console.error(error);
            let msg = 'Erreur de connexion.';
            if (error.code === 'auth/invalid-credential') msg = 'Email ou mot de passe incorrect.';
            if (error.code === 'auth/user-not-found') msg = 'Aucun compte trouvé avec cet email.';
            if (error.code === 'auth/wrong-password') msg = 'Mot de passe incorrect.';
            if (error.code === 'auth/too-many-requests') msg = 'Trop de tentatives. Réessaie plus tard.';
            showMessage('loginForm', msg, true);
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
            console.log('Compte créé :', userCredential.user.email);
            window.location.href = '/';
        } catch (error) {
            console.error(error);
            let msg = 'Erreur lors de l’inscription.';
            if (error.code === 'auth/email-already-in-use') msg = 'Cet email est déjà utilisé.';
            if (error.code === 'auth/invalid-email') msg = 'Adresse email invalide.';
            if (error.code === 'auth/weak-password') msg = 'Le mot de passe doit contenir au moins 6 caractères.';
            showMessage('registerForm', msg, true);
        }
    });
}

// ===== MOT DE PASSE OUBLIÉ =====
const forgotLink = document.querySelector('.forgot-link');
if (forgotLink) {
    forgotLink.addEventListener('click', async (e) => {
        e.preventDefault();
        const email = prompt('Entre ton adresse e-mail pour recevoir un lien de réinitialisation :');
        if (!email) return;

        try {
            await sendPasswordResetEmail(auth, email.trim());
            alert('Un email de réinitialisation a été envoyé.');
        } catch (error) {
            console.error(error);
            alert('Impossible d’envoyer l’email. Vérifie l’adresse.');
        }
    });
}
