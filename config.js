const SUPABASE_URL = "https://jzzbdxmvlgnbbsdpdouj.supabase.co";
const SUPABASE_KEY = "sb_publishable_pafwoOUxUAyYQU23wIKV2g_Hkmu6A9X";

// "supabase" comes from the library we load in the HTML pages.
// "sb" is our connection to the project.
const sb = supabase.createClient(SUPABASE_URL, SUPABASE_KEY);