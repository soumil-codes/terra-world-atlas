import React from 'react';
import { useNavigate } from 'react-router-dom';
import { ChallengePanel } from '../components/ChallengePanel';
import { useAtlas } from '../context/AtlasContext';

export const ChallengesRoute: React.FC = () => {
  const navigate = useNavigate();
  const { selectCountry } = useAtlas();

  return (
    <ChallengePanel
      onInspectCountry={(country) => {
        selectCountry(country);
        navigate('/');
      }}
    />
  );
};
