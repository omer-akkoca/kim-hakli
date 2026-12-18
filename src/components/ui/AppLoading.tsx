import React from 'react';
import { Box, Spinner } from '@/components/ui';
import { commonColors } from '@/src/constants';

interface AppLoadingProps {
  fullScreen?: boolean;
  size?: number | 'small' | 'large' | undefined;
  color?: string;
}

const AppLoading: React.FC<AppLoadingProps> = ({
  fullScreen,
  size = 'large',
  color = commonColors.primary,
}) => {
  return (
    <Box style={{ flex: fullScreen ? 1 : undefined }} className="justify-center items-center">
      <Spinner color={color} size={size} />
    </Box>
  );
};

export { AppLoading };
