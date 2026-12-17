import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import { RootState } from '../store';

interface BookmarkState {
  bookmarks: string[];
}

const initialState: BookmarkState = {
  bookmarks: [],
};

const bookmarkSlice = createSlice({
  name: 'bookmark',
  initialState,
  reducers: {
    setBookmarks: (state, action: PayloadAction<string[]>) => {
      state.bookmarks = action.payload;
    },
    addBookmark: (state, action: PayloadAction<string>) => {
      if (!state.bookmarks.includes(action.payload)) {
        state.bookmarks.push(action.payload);
      }
    },
    removeBookmark: (state, action: PayloadAction<string>) => {
      state.bookmarks = state.bookmarks.filter((e) => e !== action.payload);
    },
    resetBookmark: () => initialState,
  },
});

export const { setBookmarks, addBookmark, removeBookmark, resetBookmark } = bookmarkSlice.actions;

export const bookmarkReducer = bookmarkSlice.reducer;

export const getIsBookmarked = (state: RootState, id: string) =>
  state.bookmark.bookmarks.includes(id);
