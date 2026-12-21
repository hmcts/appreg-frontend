Feature: Application List Entries Details Bulk Action Preview Limit Validation

    @regression @applicationsList @applicationListEntry @ARCPOC-222 @ARCPOC-1513 @ARCPOC-1832 @ARCPOC-1834 @ARCPOC-1848 @ARCPOC-1849 @ARCPOC-1971
    Scenario Outline: Verify Validation Error Message For Application List Entries Details Bulk Action Preview Limit
        # Create applications list
        Given User Authenticates Via API As "user1"
        When User Makes POST API Request To "/application-lists" With Object Builder:
            | date              | todayiso                               |
            | time              | timenowhhmm-2h                         |
            | status            | OPEN                                   |
            | description       | Test Data List 1051 ALEs {SCENARIO_ID} |
            | courtLocationCode | LCCC065                                |
        Then User Verify Response Status Code Should Be "201"
        Then User Stores Response Body Property "id" As "listId"
        # Create 1 ALE
        # Entry 1 - Person applicant + Organisation respondent (EF99001)
        When User Makes POST API Request To "/application-lists/:listId/entries" With Object Builder:
            | standardApplicantCode                               | null                                |
            | applicationCode                                     | EF99001                             |
            | applicant.person.name.title                         | Mrs                                 |
            | applicant.person.name.lastName                      | Johnson {SCENARIO_ID}               |
            | applicant.person.name.firstName                     | Sarah                               |
            | applicant.person.name.middleName                    | Louise                              |
            | applicant.person.contactDetails.addressLine1        | {SCENARIO_ID} High Street           |
            | applicant.person.contactDetails.addressLine2        | Manchester                          |
            | applicant.person.contactDetails.addressLine3        | Greater Manchester                  |
            | applicant.person.contactDetails.postcode            | M1 1AA                              |
            | applicant.person.contactDetails.phone               | 0161{RANDOM}                        |
            | applicant.person.contactDetails.mobile              | 07700{RANDOM}                       |
            | applicant.person.contactDetails.email               | applicant{SCENARIO_ID}@example.com  |
            | respondent.organisation.name                        | Greenfield Consulting {SCENARIO_ID} |
            | respondent.organisation.contactDetails.addressLine1 | {SCENARIO_ID} Park Lane             |
            | respondent.organisation.contactDetails.addressLine2 | Birmingham                          |
            | respondent.organisation.contactDetails.addressLine3 | West Midlands                       |
            | respondent.organisation.contactDetails.postcode     | B1 1AA                              |
            | respondent.organisation.contactDetails.phone        | 0121{RANDOM}                        |
            | respondent.organisation.contactDetails.mobile       | 07800{RANDOM}                       |
            | wordingFields.0.key                                 | account balance                     |
            | wordingFields.0.value                               | {SCENARIO_ID}                       |
            | hasOffsiteFee                                       | false                               |
            | caseReference                                       | CASE-{RANDOM}                       |
            | accountNumber                                       | ACC-E2-{RANDOM}                     |
            | notes                                               | Case noted with ref {SCENARIO_ID}   |
            | lodgementDate                                       | todayiso                            |
        Then User Verify Response Status Code Should Be "201"
        # Upload 1051 ALEs
        When User Signs In With Microsoft SSO As "user1"
        When User Searches Application List With:
            | Date  | Time | Description                            | CourtSearch | Court | Status | Other location | CJA | CJASearch |
            | today |      | Test Data List 1051 ALEs {SCENARIO_ID} |             |       | OPEN   |                |     |           |
        When User Clicks "Select" Then "Open" Link From Menu In Row Of Table "Lists" With:
            | Date         | Time           | Location                          | Description                            | Entries | Status |
            | todaydisplay | timenowhhmm-2h | Leeds Combined Court Centre Set 7 | Test Data List 1051 ALEs {SCENARIO_ID} | 1       | OPEN   |
        Then User See "Applications" On The Page
        Then User Clicks On The Link "Bulk upload"
        Then User Sees Title of Page Contains "Bulk upload applications"
        Then User See "Bulk upload applications" On The Page
        When User Uploads The File "bulk-upload-entries-preview-limit-1051.csv"
        When User Clicks On The "Upload file" Button
        Then User Sees Validation Error Banner "There is a problem" Containing "Uploaded file must contain no more than 1,050 application entries. Split the entries into smaller files and try again."
        When User Uploads The File "bulk-upload-entries-preview-limit-1050.csv"
        # Upload 1050 ALEs
        When User Clicks On The "Upload file" Button
        # ARCPOC-1834: User Tries to move away from the page while Bulk upload is being processed
        Then User Clicks On The Link Using Exact Text Match "Applications list"
        Then User Should See The Modal Dialog With Heading "Leave the bulk upload page?"
        Then User Should See The Text "Your bulk upload is still being processed or its outcome is unknown. If you leave this page, you will not receive the outcome." In The Modal Dialog
        Then User Clicks On The Modal Dialog Cancel Button
        # Wait for the file upload to complete
        When User Waits For The File Upload To Complete
        Then User Sees Success Banner "Success Bulk upload complete" Containing Link "Click here to update fee details on newly uploaded applications"
        Then User Sees Success Banner "Success Bulk upload complete" Containing "1050 applications imported successfully."
        Then User Sees Success Banner "Success Bulk upload complete" Containing "Total fees for uploaded applications: £7,074.00"
        Then User See "Applications list" On The Page
        Then User Sees Title of Page Contains "Applications list details"
        # Different Actions Validations on 1051 ALEs (1 ALE + 1050 ALEs uploaded)
        Then User Clicks On The Breadcrumb Link "Applications list"
        When User Searches Application List With:
            | Date  | Time | Description                            | CourtSearch | Court | Status | Other location | CJA | CJASearch |
            | today |      | Test Data List 1051 ALEs {SCENARIO_ID} |             |       | OPEN   |                |     |           |
        When User Clicks "Select" Then "Open" Link From Menu In Row Of Table "Lists" With:
            | Date         | Time           | Location                          | Description                            | Status |
            | todaydisplay | timenowhhmm-2h | Leeds Combined Court Centre Set 7 | Test Data List 1051 ALEs {SCENARIO_ID} | OPEN   |
        Then User Should See The Table "Entries"
        # Action - Result Selected
        When User Checks The Select All Checkbox In Table "Entries"
        Then User See "Entries (1051 of 1051 selected)" On The Page
        When User Clicks On The "Clear selections" Button
        Then User See "Entries (0 of 1051 selected)" On The Page
        When User Checks The Select All Checkbox In Table "Entries"
        When User Clicks "Actions" Then "Result selected" From Caption Menu In Table "Entries"
        Then User Sees Validation Error Banner "There is a problem Affected rows exceeds 1050. Please reduce the number of rows selected"
        # Action - Move Entries
        When User Clicks On The "Clear selections" Button
        When User Checks The Select All Checkbox In Table "Entries"
        Then User See "Entries (1051 of 1051 selected)" On The Page
        When User Clicks "Actions" Then "Move entries" From Caption Menu In Table "Entries"
        Then User Sees Validation Error Banner "There is a problem Affected rows exceeds 1050. Please reduce the number of rows selected"
        # Action - Update officials
        When User Clicks On The "Clear selections" Button
        When User Checks The Select All Checkbox In Table "Entries"
        Then User See "Entries (1051 of 1051 selected)" On The Page
        When User Clicks "Actions" Then "Update officials" From Caption Menu In Table "Entries"
        Then User Sees Validation Error Banner "There is a problem Affected rows exceeds 1050. Please reduce the number of rows selected"
        # Action - Update fee details
        When User Clicks On The "Clear selections" Button
        When User Checks The Select All Checkbox In Table "Entries"
        Then User See "Entries (1051 of 1051 selected)" On The Page
        When User Clicks "Actions" Then "Update fee details" From Caption Menu In Table "Entries"
        Then User Sees Validation Error Banner "There is a problem Affected rows exceeds 1050. Please reduce the number of rows selected"
        # Action - Print continuous
        When User Clicks On The "Clear selections" Button
        When User Checks The Select All Checkbox In Table "Entries"
        Then User See "Entries (1051 of 1051 selected)" On The Page
        When User Clicks "Actions" Then "Print continuous" From Caption Menu In Table "Entries"
        Then User Sees Validation Error Banner "There is a problem Affected rows exceeds 1050. Please reduce the number of rows selected"
        # Action - Print page
        When User Clicks On The "Clear selections" Button
        When User Checks The Select All Checkbox In Table "Entries"
        Then User See "Entries (1051 of 1051 selected)" On The Page
        When User Clicks "Actions" Then "Print page" From Caption Menu In Table "Entries"
        Then User Sees Validation Error Banner "There is a problem Affected rows exceeds 1050. Please reduce the number of rows selected"
        # Application List Cleanup
        When User Makes DELETE API Request To "/application-lists/:listId"
        Then User Verify Response Status Code Should Be "204"
