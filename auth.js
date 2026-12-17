const SUPABASE_URL = 'https://dxgnipcoopjcueetauvc.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_yB-qPHXAbN9RlyfHn-j9fw_jDqYTTyc';

const supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

async function getCurrentUser() {
    const { data: { session } } = await supabaseClient.auth.getSession();
    return session ? session.user : null;
}

async function requireAuth() {
    const user = await getCurrentUser();
    if (!user) {
        window.location.href = 'login.html';
        return null;
    }
    return user;
}

async function signOutUser() {
    await supabaseClient.auth.signOut();
    window.location.href = 'index.html';
}
