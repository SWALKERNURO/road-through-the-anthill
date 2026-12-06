# The Road Through the Anthill

An offline assessment notebook based on Spencer H. Walker's thought experiment about artificial agency and the limits of human understanding. Open **index.html** in a browser. No install, model API, upload service or account is required.

## Run an assessment

Observe a training choice and record a candidate explanation. Read the supplied explanation. Predict all held-out choices before revealing the observed outcomes. Record a rival explanation, a discriminating intervention, the people exposed to error, and an independently checkable safeguard. Export the complete JSON report before closing the tab.

## Use observations from an AI system

Have a separate case preparer adapt **example.json**. Record the system version, sampling settings, observation dates and evidence provenance in `source`. Supply the choices and observed outcomes from actual runs. Record the proposed explanation separately. Include familiar cases under `training` and fresh cases under `cases`. Select some fresh cases where competing explanations predict different choices. Label repeated stochastic runs distinctly and retain the raw observations. Import the file locally. The bundled road planner is a synthetic demonstration.

The reviewer should not inspect the case file. Outcome concealment in the interface supports an ordinary review session. It is not a secure examination environment. Predictions on familiar or repeated cases cannot establish transfer. Accurate prediction does not establish causal understanding, deployment safety or permanent conceptual closure. Evidence about protective bounds and recovery needs independent review.
