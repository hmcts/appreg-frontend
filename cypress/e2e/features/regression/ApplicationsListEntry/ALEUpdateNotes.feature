Feature: Applications List Entry Notes Update

    @regression @applicationListEntry @ARCPOC-1333 @ARCPOC-1567 @ARCPOC-1971
    Scenario: Validate Update Notes Screen and process for Application with Existing Application Notes
        Given User Authenticates Via API As "user1"
        When User Makes POST API Request To "/application-lists" With Body:
            | date     | time  | status | description                      | courtLocationCode | durationHours | durationMinutes |
            | todayiso | 10:20 | OPEN   | Entry update Notes {SCENARIO_ID} | LCCC065           | 2             | 22              |
        Then User Verify Response Status Code Should Be "201"
        Then User Stores Response Body Property "id" As "listId"
        Then User Stores Response Body Property "description" As "initiaDescription"
        When User Makes POST API Request To "/application-lists/:listId/entries" With Object Builder:
            | standardApplicantCode                         | null                                 |
            | applicationCode                               | MX99009                              |
            | applicant.person.name.title                   | Mr                                   |
            | applicant.person.name.lastName                | Taylor {SCENARIO_ID}                 |
            | applicant.person.name.firstName               | Henry                                |
            | applicant.person.name.middleName              | James                                |
            | applicant.person.contactDetails.addressLine1  | {SCENARIO_ID} King Street            |
            | applicant.person.contactDetails.addressLine2  | Westminster                          |
            | applicant.person.contactDetails.addressLine3  | London                               |
            | applicant.person.contactDetails.addressLine4  | Greater London                       |
            | applicant.person.contactDetails.addressLine5  | United Kingdom                       |
            | applicant.person.contactDetails.postcode      | SW1A 1AA                             |
            | applicant.person.contactDetails.phone         | 0203{RANDOM}                         |
            | applicant.person.contactDetails.mobile        | 07123{RANDOM}                        |
            | applicant.person.contactDetails.email         | applicant{SCENARIO_ID}@example.com   |
            | respondent.person.name.title                  | Ms                                   |
            | respondent.person.name.lastName               | Clark {SCENARIO_ID}                  |
            | respondent.person.name.firstName              | Emily                                |
            | respondent.person.name.middleName             | Rose                                 |
            | respondent.person.contactDetails.addressLine1 | {SCENARIO_ID} Market Road            |
            | respondent.person.contactDetails.addressLine2 | Bristol                              |
            | respondent.person.contactDetails.addressLine3 | Avon                                 |
            | respondent.person.contactDetails.addressLine4 | United Kingdom                       |
            | respondent.person.contactDetails.postcode     | BS15 5AA                             |
            | respondent.person.contactDetails.phone        | 0117{RANDOM}                         |
            | respondent.person.contactDetails.mobile       | 07984{RANDOM}                        |
            | respondent.person.contactDetails.email        | respondent{SCENARIO_ID}@example.com  |
            | respondent.person.dateOfBirth                 | todayiso-25y                         |
            | feeStatuses.0.paymentReference                | REF-{RANDOM}                         |
            | feeStatuses.0.paymentStatus                   | PAID                                 |
            | feeStatuses.0.statusDate                      | todayiso                             |
            | hasOffsiteFee                                 | false                                |
            | caseReference                                 | CASE-{RANDOM}                        |
            | accountNumber                                 | ACC-{RANDOM}                         |
            | notes                                         | Original Note with ref {SCENARIO_ID} |
            | officials.0.title                             | Mr                                   |
            | officials.0.surname                           | Turner {SCENARIO_ID}                 |
            | officials.0.forename                          | Graham                               |
            | officials.0.type                              | MAGISTRATE                           |
        Then User Verify Response Status Code Should Be "201"
        Then User Stores Response Body Property "id" As "entryId"
        When User Makes POST API Request To "/application-lists/:listId/entries/:entryId/results" With Object Builder:
            | resultCode | AUTH |
        Then User Verify Response Status Code Should Be "201"
        When User Signs In With Microsoft SSO As "user1"
        When User Searches Application List With:
            | Date  | Time  | List description                 | CourtSearch | Court | Select list status | Other location description | Criminal justice area | CJASearch |
            | today | 10:20 | Entry update Notes {SCENARIO_ID} | LCCC065     |       | OPEN               |                            |                       |           |
        When User Clicks "Select" Then "Open" Link From Menu In Row Of Table "Lists" With:
            | Date         | Location                          | Entries | Status |
            | todaydisplay | Leeds Combined Court Centre Set 7 | 1       | OPEN   |
        Then User Should See Row In Table "Entries" With Values:
            | Applicant                  | Respondent                |
            | Henry Taylor {SCENARIO_ID} | Emily Clark {SCENARIO_ID} |
        Then User Clicks On The Link "List details"
        Then User Verify The Page URL Contains "#list-details"
        Then User Verifies The "List description" Textarea Has Value "Entry update Notes {SCENARIO_ID}"
        When User Clicks "Actions" Then "Close list" From The Page Header Menu
        Then User Sees Title of Page Contains "Applications list close"
        Then User Sees Warning Alert "This action will close the list, and no further updates to the applications will be allowed"
        Then User See "Are you sure you want to close this application list?" On The Page
        When User Clicks On The "Continue" Button
        Then User Sees Success Banner "Application list closed successfully" Containing "If you believe this was in error, please contact support."
        # Update Notes Process
        Then User Clicks On The Link Using Exact Text Match "Applications"
        Then User Verify The Page URL Contains "/applications"
        Then User Enters "Taylor {SCENARIO_ID}" Into The "Applicant surname" Textbox
        Then User Should See The Button "Search" Is Enabled
        When User Clicks On The "Search" Button
        When User Clicks "Update notes" Button In Row Of Table "Application list entries" With:
            | Applicant                  | Respondent                |
            | Henry Taylor {SCENARIO_ID} | Emily Clark {SCENARIO_ID} |
        Then User Sees Title of Page Contains "Update application notes"
        Then User Verifies The "Application notes" Textbox Has Value "Original Note with ref {SCENARIO_ID}"
        Then User Verifies The "Additional notes" Textbox Is Empty
        Then User Should See The Textbox "Additional notes" Is Enabled
        Then User Should See The Textbox "Application notes" Is Disabled
        Then User Verifies The Summary Table "Selected application" Contains:
            | Applicant         | Henry Taylor {SCENARIO_ID}                               |
            | Respondent        | Emily Clark {SCENARIO_ID}                                |
            | Application code  | MX99009                                                  |
            | Application title | Application for order re public health measures (person) |
            | Date              | todaydisplay                                             |
            | Fee               | Yes                                                      |
            | Resulted          | Yes                                                      |
        Then User See "You have 2969 characters remaining" On The Page
        Then User Enters "Some value" Into The "Additional notes" Textbox
        Then User See "You have 2959 characters remaining" On The Page
        When User Clicks On The "Save additional notes" Button
        Then User See "You have 2958 characters remaining" On The Page
        Then User Sees Success Banner "Success" Containing "Application entry updated successfully"
        Then User Verifies The "Application notes" Textbox Has Value "Original Note with ref {SCENARIO_ID} Some value"
        Then User Verifies The "Additional notes" Textbox Is Empty

    @regression @applicationListEntry @ARCPOC-1747 @ARCPOC-1971
    Scenario: Validate Update Notes Screen and process for Application with No Existing Application Notes
        Given User Authenticates Via API As "user1"
        When User Makes POST API Request To "/application-lists" With Body:
            | date     | time  | status | description                      | courtLocationCode | durationHours | durationMinutes |
            | todayiso | 10:20 | OPEN   | Entry update Notes {SCENARIO_ID} | LCCC065           | 2             | 22              |
        Then User Verify Response Status Code Should Be "201"
        Then User Stores Response Body Property "id" As "listId"
        Then User Stores Response Body Property "description" As "initiaDescription"
        When User Makes POST API Request To "/application-lists/:listId/entries" With Object Builder:
            | standardApplicantCode                         | null                      |
            | applicationCode                               | MX99009                   |
            | applicant.person.name.title                   | Mr                        |
            | applicant.person.name.lastName                | Taylor {SCENARIO_ID}      |
            | applicant.person.name.firstName               | Henry                     |
            | applicant.person.name.middleName              | James                     |
            | applicant.person.contactDetails.addressLine1  | {SCENARIO_ID} King Street |
            | applicant.person.contactDetails.addressLine2  | Westminster               |
            | applicant.person.contactDetails.addressLine3  | London                    |
            | applicant.person.contactDetails.addressLine4  | Greater London            |
            | applicant.person.contactDetails.addressLine5  | United Kingdom            |
            | applicant.person.contactDetails.postcode      | SW1A 1AA                  |
            | applicant.person.contactDetails.phone         | 0203{RANDOM}              |
            | applicant.person.contactDetails.mobile        | 07123{RANDOM}             |
            | applicant.person.contactDetails.email         |                           |
            | respondent.person.name.title                  | Ms                        |
            | respondent.person.name.lastName               | Clark {SCENARIO_ID}       |
            | respondent.person.name.firstName              | Emily                     |
            | respondent.person.name.middleName             | Rose                      |
            | respondent.person.contactDetails.addressLine1 | {SCENARIO_ID} Market Road |
            | respondent.person.contactDetails.addressLine2 | Bristol                   |
            | respondent.person.contactDetails.addressLine3 | Avon                      |
            | respondent.person.contactDetails.addressLine4 | United Kingdom            |
            | respondent.person.contactDetails.postcode     | BS15 5AA                  |
            | respondent.person.contactDetails.phone        | 0117{RANDOM}              |
            | respondent.person.contactDetails.mobile       | 07984{RANDOM}             |
            | respondent.person.contactDetails.email        |                           |
            | respondent.person.dateOfBirth                 | todayiso-25y              |
            | feeStatuses.0.paymentReference                | REF-{RANDOM}              |
            | feeStatuses.0.paymentStatus                   | PAID                      |
            | feeStatuses.0.statusDate                      | todayiso                  |
            | hasOffsiteFee                                 | false                     |
            | caseReference                                 | CASE-{RANDOM}             |
            | accountNumber                                 | ACC-{RANDOM}              |
            | notes                                         |                           |
            | officials.0.title                             | Mr                        |
            | officials.0.surname                           | Turner {SCENARIO_ID}      |
            | officials.0.forename                          | Graham                    |
            | officials.0.type                              | MAGISTRATE                |
        Then User Verify Response Status Code Should Be "201"
        Then User Stores Response Body Property "id" As "entryId"
        When User Makes POST API Request To "/application-lists/:listId/entries/:entryId/results" With Object Builder:
            | resultCode | AUTH |
        Then User Verify Response Status Code Should Be "201"
        When User Signs In With Microsoft SSO As "user1"
        When User Searches Application List With:
            | Date  | Time  | List description                 | CourtSearch | Court | Select list status | Other location description | Criminal justice area | CJASearch |
            | today | 10:20 | Entry update Notes {SCENARIO_ID} | LCCC065     |       | OPEN               |                            |                       |           |
        When User Clicks "Select" Then "Open" Link From Menu In Row Of Table "Lists" With:
            | Date         | Location                          | Entries | Status |
            | todaydisplay | Leeds Combined Court Centre Set 7 | 1       | OPEN   |
        Then User Should See Row In Table "Entries" With Values:
            | Applicant                  | Respondent                |
            | Henry Taylor {SCENARIO_ID} | Emily Clark {SCENARIO_ID} |
        Then User Clicks On The Link "List details"
        Then User Verify The Page URL Contains "#list-details"
        Then User Verifies The "List description" Textarea Has Value "Entry update Notes {SCENARIO_ID}"
        When User Clicks "Actions" Then "Close list" From The Page Header Menu
        Then User Sees Title of Page Contains "Applications list close"
        Then User Sees Warning Alert "This action will close the list, and no further updates to the applications will be allowed"
        Then User See "Are you sure you want to close this application list?" On The Page
        When User Clicks On The "Continue" Button
        Then User Sees Success Banner "Application list closed successfully" Containing "If you believe this was in error, please contact support."
        Then User Clicks On The Link Using Exact Text Match "Applications"
        Then User Verify The Page URL Contains "/applications"
        Then User Enters "Taylor {SCENARIO_ID}" Into The "Applicant surname" Textbox
        Then User Should See The Button "Search" Is Enabled
        When User Clicks On The "Search" Button
        When User Clicks "Update notes" Button In Row Of Table "Application list entries" With:
            | Applicant                  | Respondent                |
            | Henry Taylor {SCENARIO_ID} | Emily Clark {SCENARIO_ID} |
        Then User Sees Title of Page Contains "Update application notes"
        Then User Should Not See The Textbox "Application notes"
        Then User See "There are no existing application notes." On The Page
        Then User Verifies The "Additional notes" Textbox Is Empty
        Then User Should See The Textbox "Additional notes" Is Enabled
        Then User Verifies The Summary Table "Selected application" Contains:
            | Applicant         | Henry Taylor {SCENARIO_ID}                               |
            | Respondent        | Emily Clark {SCENARIO_ID}                                |
            | Application code  | MX99009                                                  |
            | Application title | Application for order re public health measures (person) |
            | Date              | todaydisplay                                             |
            | Fee               | Yes                                                      |
            | Resulted          | Yes                                                      |
        Then User See "You have 3000 characters remaining" On The Page
        Then User Enters "Some value" Into The "Additional notes" Textbox
        Then User See "You have 2990 characters remaining" On The Page
        When User Clicks On The "Save additional notes" Button
        Then User See "You have 2989 characters remaining" On The Page
        Then User Sees Success Banner "Success" Containing "Application entry updated successfully"
        Then User Should See The Textbox "Application notes"
        Then User Should See The Textbox "Application notes" Is Disabled
        Then User Verifies The "Application notes" Textbox Has Value "Some value"
        Then User Verifies The "Additional notes" Textbox Is Empty
