import { useCallback } from 'react';
import { BookmarkFillVector, BookmarkOutlineVector } from '@/assets';
import { getIsBookmarked, useAppSelector } from '@/src/store';
import { useAddBookmarkStory, useRemoveBookmark } from '@/src/actions';
import { BookmarkParams } from '@/src/types';
import { getErrorMessage } from '@/src/utils';
import { useToast } from './useToast';

const useBookmark = (id: string) => {
  const userId = useAppSelector((state) => state.auth.user?.id ?? '');
  const isBookmarked = useAppSelector((state) => getIsBookmarked(state, id));

  const { show } = useToast();

  const { mutate: add, isPending: addPending } = useAddBookmarkStory();
  const { mutate: remove, isPending: removePending } = useRemoveBookmark();

  const BookmarkIcon = isBookmarked ? BookmarkFillVector : BookmarkOutlineVector;

  const loading = addPending || removePending;

  const toggleBookmark = useCallback(() => {
    if (!userId) return;

    const params: BookmarkParams = {
      storyId: id,
      userId,
    };

    const onError = (error: Error) =>
      show({ type: 'error', title: 'İşlem başarısız', description: getErrorMessage(error) });

    if (isBookmarked) {
      remove(params, { onError });
      return;
    }

    add(params, { onError });
  }, [id, userId, isBookmarked, add, remove, show]);

  return { BookmarkIcon, toggleBookmark, loading };
};

export { useBookmark };
