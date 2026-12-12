(() => {
    'use strict';

    const { FIELD_BY_ID, FOOTER } = ServiceProgram.programConfig;
    const { displayValue, isOmitted } = ServiceProgram.textUtils;
    const { formatLongDate } = ServiceProgram.dateUtils;

    function build(snapshot) {
        const lines = snapshot.order
            .filter(id => !isOmitted(snapshot.values[id]))
            .map(id => `• ${FIELD_BY_ID[id].label}: ${displayValue(snapshot.values[id])}`);
        return [
            `Programa: ${formatLongDate(snapshot.date)}.`,
            ...lines,
            '',
            FOOTER.quote,
            FOOTER.blessing
        ].join('\n');
    }

    ServiceProgram.shareText = Object.freeze({ build });
})();
// Created by: @xorodev (CipherCoreDev). 2026