import { supabase } from "../supabase";

export async function handleClientAccessMobile(clerkUser: any) {
  try {
    const { data: existingUser, error: selectError } = await supabase
      .from("users")
      .select("id, user_id, brgy_id, user_type, name, email")
      .eq("user_id", clerkUser.id)
      .maybeSingle();

    if (selectError) {
      console.error("Error fetching user", selectError);
      return null;
    }

    if (existingUser) {
      return existingUser;
    }

    // Create new user
    const name =
      clerkUser?.username ||
      clerkUser.emailAddresses?.[0]?.emailAddress ||
      null;
    const email = clerkUser.emailAddresses?.[0]?.emailAddress || null;
    const phone = clerkUser.phoneNumbers?.[0]?.phoneNumber || null;

    const { data: newUser, error: insertError } = await supabase
      .from("users")
      .insert({
        user_id: clerkUser.id,
        name,
        email,
        phone_number: phone,
        user_type: "unverified",
        imageUrl: clerkUser.imageUrl ?? null,
      })
      .select()
      .maybeSingle();

    if (insertError) {
      console.error("Error creating new user", insertError);
      console.warn("User profile missing → logging out user...");
      return null;
    }

    return newUser;
  } catch (err) {
    console.error("Unexpected error in handleClientAccessMobile:", err);
    return null;
  }
}
