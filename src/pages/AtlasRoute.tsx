import React from 'react';
import { CountryPanel } from '../components/CountryPanel';
import { RegionPanel } from '../components/RegionPanel';
import { SearchBar } from '../components/SearchBar';
import { useAtlas } from '../context/AtlasContext';

export const AtlasRoute: React.FC = () => {
  const {
    selectedCountry,
    viewMode,
    advancedMode,
    selectedRegion,
    detailFeatures,
    isLoadingDetail,
    detailError,
    selectCountry,
    clearCountrySelection,
    selectRandomCountry,
    enterDetailMode,
    exitDetailMode,
    selectRegion,
    requestFocusSelected,
    requestFocusRegion,
  } = useAtlas();

  const isDetailActive = viewMode === 'detail' && selectedCountry !== null;
  const regionPropsList = detailFeatures.map((f) => f.properties);

  if (isDetailActive) {
    return (
      <RegionPanel
        country={selectedCountry}
        regions={regionPropsList}
        selectedRegion={selectedRegion}
        isLoadingMap={isLoadingDetail}
        mapError={detailError}
        onSelectRegion={(region, recenter) => selectRegion(region, recenter)}
        onClearRegion={() => selectRegion(null)}
        onRecenterRegion={requestFocusRegion}
        onExitDetail={exitDetailMode}
      />
    );
  }

  return (
    <>
      <SearchBar
        selectedCountry={selectedCountry}
        onSelectCountry={selectCountry}
        onClearSelection={clearCountrySelection}
        onRandomCountry={selectRandomCountry}
      />

      {selectedCountry && (
        <CountryPanel
          key={selectedCountry.cca3}
          country={selectedCountry}
          advancedMode={advancedMode}
          onClose={clearCountrySelection}
          onRecenter={requestFocusSelected}
          onSelectCountry={selectCountry}
          onEnterDetailMode={() => enterDetailMode(selectedCountry)}
        />
      )}
    </>
  );
};
