/* ========================================================================
   AIZENGRAM - ENTERPRISE LOGIC CONTROLLER
   ======================================================================== */

// 1. IMPORT FIREBASE MODULES
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.8.1/firebase-app.js";
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut, onAuthStateChanged, signInWithEmailAndPassword, createUserWithEmailAndPassword } from "https://www.gstatic.com/firebasejs/10.8.1/firebase-auth.js";
// --- NEW: Added updateDoc to the firestore imports ---
import { getFirestore, doc, setDoc, getDoc, collection, addDoc, serverTimestamp, onSnapshot, query, orderBy, where, updateDoc } from "https://www.gstatic.com/firebasejs/10.8.1/firebase-firestore.js";

// 2. YOUR FIREBASE CONFIGURATION
const firebaseConfig = {
  apiKey: "AIzaSyDtTWrs0hPWyclYorQ1jxFJ_JPBSMnrjv4",
  authDomain: "aizengram.firebaseapp.com",
  projectId: "aizengram",
  storageBucket: "aizengram.firebasestorage.app",
  messagingSenderId: "101244739091",
  appId: "1:101244739091:web:030bae57cbdec05d50e9e6",
  measurementId: "G-W68VZ1NY6B"
};

// Initialize Firebase App, Auth, and Database
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const provider = new GoogleAuthProvider();

// Global State
let currentUser = null;
let currentChatUserId = null; 

/* ========================================================================
   DOM ELEMENTS
   ======================================================================== */
const screens = {
    auth: document.getElementById('auth-screen'),
    setup: document.getElementById('setup-overlay'),
    chats: document.getElementById('chats-screen'),
    search: document.getElementById('search-screen'),
    profile: document.getElementById('profile-screen'),
    dm: document.getElementById('active-chat-screen'),
    settings: document.getElementById('settings-screen')
};

const mainHeader = document.getElementById('main-header');
const bottomNav = document.getElementById('bottom-nav');
const headerSettingsIcon = document.getElementById('header-settings-icon');

const googleLoginBtn = document.getElementById('google-login-btn');
const logoutBtn = document.getElementById('logout-btn');
const setupForm = document.getElementById('setup-form');
const setupUsername = document.getElementById('setup-username');

const loginForm = document.getElementById('login-form');
const loginEmail = document.getElementById('login-email');
const loginPassword = document.getElementById('login-password');
const loginSubmitBtn = document.getElementById('login-submit-btn');
const toggleSignupBtn = document.getElementById('toggle-signup-btn');

const navBtns = {
    chats: document.getElementById('nav-chats'),
    search: document.getElementById('nav-search'),
    profile: document.getElementById('nav-profile')
};
const closeSettingsBtn = document.getElementById('close-settings-btn');
const backToChatsBtn = document.querySelector('.back-to-chats-btn');

const chatListContainer = document.getElementById('chat-list-container');
const messageHistory = document.getElementById('message-history');
const chatForm = document.getElementById('chat-form');
const chatTextInput = document.getElementById('chat-text-input');
const emptyChatState = document.getElementById('empty-chat-state');
const skeletonLoader = document.getElementById('chat-skeleton-loader');

const searchInput = document.getElementById('search-input');
const searchResultsContainer = document.getElementById('search-results-container');
const darkModeToggle = document.getElementById('dark-mode-toggle');

// --- NEW: Added DOM elements for the profile editing form ---
const editProfileForm = document.getElementById('edit-profile-form');
const editDisplayNameInput = document.getElementById('edit-display-name');
const editPhotoUrlInput = document.getElementById('edit-photo-url');


/* ========================================================================
   UTILITY FUNCTIONS
   ======================================================================== */
function showToast(message) {
    const container = document.getElementById('toast-container');
    const toast = document.createElement('div');
    toast.classList.add('toast');
    toast.textContent = message;
    container.appendChild(toast);
    setTimeout(() => { toast.remove(); }, 3000);
}

// **UPDATED ROUTER: Fixes the blank/black screen issue**
function showScreen(screenName) {
    ['chats', 'search', 'profile'].forEach(s => {
        screens[s].classList.remove('active');
        screens[s].style.display = 'none'; 
    });
    
    Object.values(navBtns).forEach(btn => btn.classList.remove('active'));

    screens[screenName].classList.add('active');
    screens[screenName].style.display = 'flex'; 
    navBtns[screenName].classList.add('active');

    headerSettingsIcon.style.display = (screenName === 'profile') ? 'flex' : 'none';
}

/* ========================================================================
   AUTHENTICATION & ONBOARDING LOGIC
   ======================================================================== */

let isSignUpMode = false;

toggleSignupBtn.addEventListener('click', () => {
    isSignUpMode = !isSignUpMode;
    if (isSignUpMode) {
        loginSubmitBtn.textContent = "Create Account";
        toggleSignupBtn.textContent = "Log In instead";
    } else {
        loginSubmitBtn.textContent = "Log In";
        toggleSignupBtn.textContent = "Sign up";
    }
});

loginForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const email = loginEmail.value.trim();
    const password = loginPassword.value.trim();

    if (!email || password.length < 8) {
        return showToast("Please enter a valid email and 8+ char password.");
    }

    if (isSignUpMode) {
        createUserWithEmailAndPassword(auth, email, password)
            .then(() => showToast("Account created!"))
            .catch(error => showToast(error.message));
    } else {
        signInWithEmailAndPassword(auth, email, password)
            .then(() => showToast("Logged in!"))
            .catch(error => showToast("Invalid email or password."));
    }
});

// **UPDATED AUTH WATCHER: Fixes the flow after login**
onAuthStateChanged(auth, async (user) => {
    if (user) {
        currentUser = user;
        try {
            const userDoc = await getDoc(doc(db, "users", user.uid));
            
            if (userDoc.exists()) {
                // Returning user: Show the main app
                screens.auth.style.display = 'none';
                screens.setup.style.display = 'none';
                mainHeader.style.display = 'flex';
                bottomNav.style.display = 'flex';
                showScreen('chats');
                loadAllUsers(); 
            } else {
                // New user: Show the setup screen
                screens.auth.style.display = 'none';
                screens.setup.style.display = 'flex'; 
                screens.setup.classList.add('active');
            }
        } catch (err) {
            console.error(err);
            showToast("Database error. Check your Firestore rules!");
        }
    } else {
        // Logged out
        currentUser = null;
        screens.auth.style.display = 'flex';
        screens.setup.style.display = 'none';
        mainHeader.style.display = 'none';
        bottomNav.style.display = 'none';
        ['chats', 'search', 'profile', 'dm'].forEach(s => screens[s].style.display = 'none');
    }
});

googleLoginBtn.addEventListener('click', () => {
    signInWithPopup(auth, provider).catch(error => showToast(error.message));
});

logoutBtn.addEventListener('click', () => {
    signOut(auth).then(() => {
        screens.settings.classList.remove('open');
        loginForm.reset(); 
        showToast("Logged out successfully.");
    });
});

setupForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const username = setupUsername.value.trim().toLowerCase();
    
    if (username.length < 3) return showToast("Username too short.");

    try {
        await setDoc(doc(db, "users", currentUser.uid), {
            uid: currentUser.uid,
            displayName: currentUser.email ? currentUser.email.split('@')[0] : "New User",
            email: currentUser.email || "No Email",
            photoURL: currentUser.photoURL || "https://via.placeholder.com/90",
            username: "@" + username,
            createdAt: serverTimestamp()
        });

        showToast("Profile created!");
        screens.setup.style.display = 'none';
        mainHeader.style.display = 'flex';
        bottomNav.style.display = 'flex';
        showScreen('chats');
        loadAllUsers(); 

    } catch (error) {
        console.error("Setup Error:", error);
        showToast("Error saving profile. Check Firestore rules.");
    }
});


/* ========================================================================
   MAIN APPLICATION LOGIC
   ======================================================================== */
function loadAllUsers() {
    const usersRef = collection(db, "users");
    onSnapshot(usersRef, (snapshot) => {
        searchResultsContainer.innerHTML = ''; 
        snapshot.forEach((doc) => {
            const userData = doc.data();
            if (userData.uid !== currentUser.uid) {
                const userElement = document.createElement('div');
                userElement.classList.add('user-list-item');
                userElement.innerHTML = `
                    <img src="${userData.photoURL}" class="avatar" alt="avatar">
                    <div class="user-info">
                        <div class="user-name">${userData.displayName}</div>
                        <div class="user-subtext">${userData.username}</div>
                    </div>
                `;
                userElement.addEventListener('click', () => openDirectMessage(userData));
                searchResultsContainer.appendChild(userElement);
            }
        });
    });
}

searchInput.addEventListener('input', (e) => {
    const term = e.target.value.toLowerCase();
    const allUserItems = searchResultsContainer.querySelectorAll('.user-list-item');
    allUserItems.forEach(item => {
        const name = item.querySelector('.user-name').textContent.toLowerCase();
        const username = item.querySelector('.user-subtext').textContent.toLowerCase();
        if (name.includes(term) || username.includes(term)) {
            item.style.display = 'flex';
        } else {
            item.style.display = 'none';
        }
    });
});

function openDirectMessage(targetUser) {
    currentChatUserId = targetUser.uid;
    document.getElementById('active-chat-name').textContent = targetUser.displayName;
    document.getElementById('active-chat-avatar').src = targetUser.photoURL;
    screens.dm.style.display = 'flex';
    loadChatMessages(targetUser.uid);
}

backToChatsBtn.addEventListener('click', () => {
    screens.dm.style.display = 'none';
    currentChatUserId = null;
});


/* ========================================================================
   REAL-TIME CHAT ENGINE
   ======================================================================== */
chatForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const text = chatTextInput.value.trim();
    if (text === "" || !currentChatUserId) return;

    try {
        await addDoc(collection(db, "messages"), {
            text: text,
            senderId: currentUser.uid,
            receiverId: currentChatUserId,
            createdAt: serverTimestamp()
        });
        chatTextInput.value = ""; 
    } catch (error) {
        console.error("Error sending message: ", error);
        showToast("Failed to send message.");
    }
});

let unsubscribeMessages = null; 

function loadChatMessages(otherUserId) {
    messageHistory.innerHTML = ""; 
    const q = query(collection(db, "messages"), orderBy("createdAt", "asc"));
    
    if (unsubscribeMessages) unsubscribeMessages();

    unsubscribeMessages = onSnapshot(q, (snapshot) => {
        messageHistory.innerHTML = ""; 
        snapshot.forEach((doc) => {
            const msg = doc.data();
            const isSentByMe = msg.senderId === currentUser.uid && msg.receiverId === otherUserId;
            const isSentByThem = msg.senderId === otherUserId && msg.receiverId === currentUser.uid;

            if (isSentByMe || isSentByThem) {
                const bubble = document.createElement('div');
                bubble.classList.add('message-wrapper', isSentByMe ? 'sent' : 'received');
                
                let timeString = "";
                if (msg.createdAt) {
                    timeString = msg.createdAt.toDate().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
                }

                bubble.innerHTML = `
                    <div class="message-bubble">${msg.text}</div>
                    <span class="message-time">${timeString}</span>
                `;
                messageHistory.appendChild(bubble);
            }
        });
        messageHistory.scrollTop = messageHistory.scrollHeight;
    });
}

/* ========================================================================
   EVENT LISTENERS: NAVIGATION & UI
   ======================================================================== */
navBtns.chats.addEventListener('click', () => showScreen('chats'));
navBtns.search.addEventListener('click', () => showScreen('search'));
navBtns.profile.addEventListener('click', () => {
    showScreen('profile');
    document.getElementById('display-name').textContent = currentUser.displayName || currentUser.email;
    document.getElementById('profile-avatar-display').src = currentUser.photoURL || "https://via.placeholder.com/100";
    
    // --- NEW: Pre-fill the edit inputs when opening the profile ---
    if (editDisplayNameInput) editDisplayNameInput.value = currentUser.displayName || "";
    if (editPhotoUrlInput) editPhotoUrlInput.value = currentUser.photoURL || "";
});

headerSettingsIcon.addEventListener('click', () => screens.settings.classList.add('open'));
closeSettingsBtn.addEventListener('click', () => screens.settings.classList.remove('open'));

darkModeToggle.addEventListener('change', (e) => {
    if (e.target.checked) {
        document.documentElement.setAttribute('data-theme', 'dark');
        document.getElementById('theme-color-meta').setAttribute('content', '#000000');
    } else {
        document.documentElement.setAttribute('data-theme', 'light');
        document.getElementById('theme-color-meta').setAttribute('content', '#ffffff');
    }
});

window.addEventListener('offline', () => document.getElementById('offline-banner').style.display = 'block');
window.addEventListener('online', () => document.getElementById('offline-banner').style.display = 'none');


/* ========================================================================
   NEW: PROFILE EDITING LOGIC
   ======================================================================== */
// Check if the form exists in the DOM to prevent errors
if (editProfileForm) {
    editProfileForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        
        const newName = editDisplayNameInput.value.trim();
        const newPhoto = editPhotoUrlInput.value.trim();

        if (newName.length < 2) {
            return showToast("Display name must be at least 2 characters.");
        }

        try {
            // 1. Point to the specific user's document
            const userRef = doc(db, "users", currentUser.uid);
            
            // 2. Update only the specific fields in Firestore
            await updateDoc(userRef, {
                displayName: newName,
                photoURL: newPhoto || currentUser.photoURL
            });

            // 3. Update the local currentUser object
            currentUser.displayName = newName;
            if (newPhoto) currentUser.photoURL = newPhoto;

            // 4. Update the UI instantly
            document.getElementById('display-name').textContent = newName;
            document.getElementById('profile-avatar-display').src = currentUser.photoURL;

            showToast("Profile updated successfully!");
            
        } catch (error) {
            console.error("Error updating profile:", error);
            showToast("Failed to update profile. Check permissions.");
        }
    });
}