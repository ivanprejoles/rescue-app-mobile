import { createClient } from "@supabase/supabase-js";
import "react-native-url-polyfill/auto";

const supabaseUrl = "https://ymtevtoiztkvtlyaxruv.supabase.co";
const supabaseAnonKey =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InltdGV2dG9penRrdnRseWF4cnV2Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTAzMDA0MzcsImV4cCI6MjA2NTg3NjQzN30.ykrfwp4aIh9FpSlWlB1sx2EpJOQFkpbCb_jiYTq7_uA";

export const supabase = createClient(supabaseUrl, supabaseAnonKey);
