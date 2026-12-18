import { LOGO } from '@/assets';
import { IAllTimeLeaderboardUserWithAvatarUrl } from '@/src/types';

/** Önce yüklenen profil fotoğrafı, sonra sağlayıcı (Google/Apple) fotoğrafı, yoksa logo. */
export const getLeaderAvatarSource = (profile: IAllTimeLeaderboardUserWithAvatarUrl) => {
  const uri = profile.avatar_path_url ?? profile.avatar_url;
  return uri ? { uri } : LOGO;
};
