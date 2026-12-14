/**
 * Stores form submissions in the existing Supabase project through its REST API.
 * The anon key is public by design; access is governed by the row-level security
 * policies in Supabase. Keep these values in step with public/js/supabase-config.js,
 * which the admin pages use.
 */
const PROJECT_URL = 'https://fkpkpdcatpaadngzkyxo.supabase.co'
const ANON_KEY =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZrcGtwZGNhdHBhYWRuZ3preXhvIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzk2NDg4NzksImV4cCI6MjA5NTIyNDg3OX0.kBqEUw8Uy9pWdIcXoviwGmXU0KsUK2vgFo2DINN25yI'

export type FormTable = 'applications' | 'contact_messages'

export async function insertRow(table: FormTable, row: Record<string, string>): Promise<void> {
  const response = await fetch(`${PROJECT_URL}/rest/v1/${table}`, {
    method: 'POST',
    headers: { apikey: ANON_KEY, Authorization: `Bearer ${ANON_KEY}`, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
    body: JSON.stringify([row]),
    signal: AbortSignal.timeout(20_000),
  })
  if (!response.ok) throw new Error(`Supabase responded ${response.status}`)
}
