const SUPABASE_URL = "https://xgrsmxsmwifmztimipgx.supabase.co";

const SUPABASE_KEY = "sb_publishable_C9r0RttY26Z2KQmXqff0YA_C6O8ackh";

const { createClient } = supabase;

const supabaseClient = createClient(
    SUPABASE_URL,
    SUPABASE_KEY
);