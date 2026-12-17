import { createClient } from 'npm:@supabase/supabase-js@2';

// Hesap silme: kullanıcı "deleted" olarak işaretlenir (soft delete),
// cihazlarına bildirim gitmemesi için push token'ları pasifleştirilir.
// Hesap, destek üzerinden yeniden etkinleştirilebilir.
Deno.serve(async (req) => {
  if (req.method !== 'POST') {
    return Response.json({ error: 'Method Not Allowed' }, { status: 405 });
  }

  try {
    const authHeader = req.headers.get('Authorization');

    if (!authHeader?.startsWith('Bearer ')) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    );

    const token = authHeader.slice('Bearer '.length);

    const {
      data: { user },
      error: getUserError,
    } = await supabase.auth.getUser(token);

    if (getUserError || !user) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const now = new Date().toISOString();

    const { error: updateError } = await supabase
      .from('users')
      .update({ status: 'deleted', updated_at: now })
      .eq('id', user.id);

    if (updateError) {
      return Response.json({ error: updateError.message }, { status: 500 });
    }

    const { error: tokenError } = await supabase
      .from('push_tokens')
      .update({ is_active: false, updated_at: now })
      .eq('user_id', user.id);

    if (tokenError) {
      console.error('Push token deactivation error:', tokenError.message);
    }

    return Response.json({ success: true }, { status: 200 });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Internal server error';
    return Response.json({ error: message }, { status: 500 });
  }
});
