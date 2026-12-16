import React from 'react';
import { useNavigate } from 'react-router-dom';
import { ComparePanel } from '../components/ComparePanel';
import { useAtlas } from '../context/AtlasContext';

export const CompareRoute: React.FC = () => {
  const navigate = useNavigate();
  const {
    comparedCountries,
    compareWidth,
    setCompareWidth,
    addCompareCountry,
    removeCompareCountry,
    resetCompareDefault,
    selectCountry,
  } = useAtlas();

  return (
    <ComparePanel
      comparedCountries={comparedCountries}
      width={compareWidth}
      onWidthChange={setCompareWidth}
      onAddCountry={addCompareCountry}
      onRemoveCountry={removeCompareCountry}
      onResetDefault={resetCompareDefault}
      onInspectCountry={(country) => {
        selectCountry(country);
        navigate('/');
      }}
    />
  );
};
