Feature: Combined application list report

  @regression @reports
  Scenario: Combined application list report - Preview, download and re-download from Recent reports
    Given User Has No Downloaded CSVs
    And User Authenticates Via API As "user1"
    When User Makes POST API Request To "/application-lists" With Object Builder:
      | date                     | todayiso-1d                           |
      | time                     | 10:20                                 |
      | status                   | OPEN                                  |
      | description              | Combined preview target {SCENARIO_ID} |
      | otherLocationDescription | Combined venue {SCENARIO_ID}          |
      | cjaCode                  | 01                                    |
    Then User Verify Response Status Code Should Be "201"
    And User Stores Response Body Property "id" As "previewListId"
    # Submit the target job without triggering the form's automatic download.
    When User Makes POST API Request To "/reports/combined-application-list/jobs" With Object Builder:
      | dateFrom                          | todayiso-1d                  |
      | dateTo                            | todayiso-1d                  |
      | location.otherLocationDescription | Combined venue {SCENARIO_ID} |
      | repeatListDetails                 | false                        |
    Then User Verify Response Status Code Should Be "202"
    And User Stores Response Body Property "id" As "combinedJobId"
    # Complete a different report so Recent reports has two report types.
    When User Signs In With Microsoft SSO As "user1"
    And User Clicks On The Link Using Exact Text Match "Reports"
    And User Selects The Radio Button "List maintenance"
    And User Set Date Field "Date from" To "today-1d"
    And User Set Date Field "Date to" To "today"
    And User Toggles The Accordion "Advanced filters"
    And User Enters "Combined preview target {SCENARIO_ID}" Into The "List description" Textbox
    And User Clicks On The "Download CSV" Button
    Then User Waits For The Report Download To Complete
    And User Sees Success Banner "Report downloaded" Containing "The list maintenance report has downloaded."
    And User Clears Downloaded CSVs
    When User Makes GET API Request To "/reports/jobs"
    Then User Verify Response Status Code Should Be "200"
    And User Verify Response Body Array Property "" Should Contain Objects:
      | id             | type                             |
      | :combinedJobId | COMBINED_APPLICATION_LIST_REPORT |
      |                | LIST_MAINTENANCE_REPORT          |
    When User Refreshes The Page
    Then User Should See The Table "Recently completed reports"
    When User Clicks "Select" In Row Of Table "Recently completed reports" And Verify Menu Options "Preview, Download"
      | Report type               |
      | Combined application list |
    Given User Starts Capturing Pop Up Windows
    When User Clicks "Select" Then "Preview" Link From Menu In Row Of Table "Recently completed reports" With:
      | Report type               |
      | Combined application list |
    Then User Should See Pop Up Window Named "appreg-report-preview"
    And User Should See Pop Up Window URL Contains "/reports/:combinedJobId/preview"
    When User Opens The Captured Pop Up Window
    Then User Sees Page Heading "Report preview"
    And User See "Combined application list" On The Page
    And User See "Completed todaydisplay at timenowhhmm UK time" On The Page
    And User Should See Row 1 In Table "Report contents" With Values:
      | Application List                      | Other Location               | List Status |
      | Combined preview target {SCENARIO_ID} | Combined venue {SCENARIO_ID} | OPEN        |
    And No Report Is Downloaded
    When User Clicks On The "Download CSV" Button
    Then User Verifies CSV "combined_application_list_report-" Is Downloaded
    And User Verifies Latest Downloaded CSV Contains Text "Combined Application List Report" In Row 1
    And User Verifies Latest Downloaded CSV Contains Text "Combined preview target"
    When User Closes The Report Preview And Returns To Recent Reports
    Then User Clears Downloaded CSVs
    Given User Starts Capturing Pop Up Windows
    When User Clicks "Select" Then "Preview" Link From Menu In Row Of Table "Recently completed reports" With:
      | Report type               |
      | Combined application list |
    Then User Should See Pop Up Window URL Contains "/reports/:combinedJobId/preview"
    When User Opens The Captured Pop Up Window
    Then User Should See The Table "Report contents"
    And No Report Is Downloaded
    When User Closes The Report Preview And Returns To Recent Reports
    Then User Should See The Table "Recently completed reports"
    And No Report Is Downloaded
    When User Starts Monitoring Report Generation Requests
    And User Clicks "Select" Then "Download" Button From Menu In Row Of Table "Recently completed reports" With:
      | Report type               |
      | Combined application list |
    Then User Verifies CSV "combined_application_list_report-" Is Downloaded
    And User Verifies Latest Downloaded CSV Contains Text "Combined Application List Report" In Row 1
    And User Verifies Latest Downloaded CSV Contains Text "Combined preview target"
    And User See "The combined application list report has downloaded." On The Page
    And No Report Generation Request Is Made
    And User Clears Downloaded CSVs
    When User Makes DELETE API Request To "/application-lists/:previewListId"
    Then User Verify Response Status Code Should Be "204"
