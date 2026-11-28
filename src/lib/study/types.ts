import type { Database } from "@/integrations/supabase/types";
export type Session = Database["public"]["Tables"]["sessions"]["Row"];
export type Message = Database["public"]["Tables"]["messages"]["Row"];
export type ReportRow = Database["public"]["Tables"]["reports"]["Row"];
