import { When } from '@badeball/cypress-cucumber-preprocessor';

import { CsvDownloadHelper } from '../../../../support/helper/download/csv/CsvDownloadHelper';

When('User Starts Monitoring Recent Report Downloads', () => {
  CsvDownloadHelper.monitorReportDownloads();
});

When('User Closes The Report Preview And Returns To Recent Reports', () => {
  CsvDownloadHelper.closePreviewAndReturnToReports();
});
