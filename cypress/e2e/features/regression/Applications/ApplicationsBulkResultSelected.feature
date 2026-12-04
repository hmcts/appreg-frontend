Feature: Applications Bulk Result Selected

    @regression @ARCPOC-214 @ARCPOC-1335 @ARCPOC-1495 @ARCPOC-1512 @ARCPOC-1360 @ARCPOC-1228 @ARCPOC-1957 @ARCPOC-1971
    Scenario Outline: Bulk result selected applications from Applications search page
        # Setup: Create Application List and Entry via API
        Given User Authenticates Via API As "<User>"
        When User Makes POST API Request To "/application-lists" With Body:
            | date     | time           | status | description                                  | durationHours | durationMinutes | courtLocationCode |
            | todayiso | timenowhhmm-2h | OPEN   | Applications to review at Test_{SCENARIO_ID} | 2             | 22              | LCCC065           |
        Then User Verify Response Status Code Should Be "201"
        Then User Stores Response Body Property "id" As "listId"
        # Entry 1 - Standard applicant + Person respondent
        When User Makes POST API Request To "/application-lists/:listId/entries" With Object Builder:
            | standardApplicantCode                         | BGAS                                      |
            | applicationCode                               | AD99001                                   |
            | respondent.person.name.title                  | Mr                                        |
            | respondent.person.name.lastName               | Smith {SCENARIO_ID}                       |
            | respondent.person.name.firstName              | John                                      |
            | respondent.person.name.middleName             | Edward                                    |
            | respondent.person.contactDetails.addressLine1 | 10 Downing Street                         |
            | respondent.person.contactDetails.addressLine2 | Westminster                               |
            | respondent.person.contactDetails.addressLine3 | London                                    |
            | respondent.person.contactDetails.addressLine4 | Greater London                            |
            | respondent.person.contactDetails.addressLine5 | United Kingdom                            |
            | respondent.person.contactDetails.postcode     | SW1A 2AA                                  |
            | respondent.person.contactDetails.phone        | 01225 123456                              |
            | respondent.person.contactDetails.mobile       | 07123456789                               |
            | respondent.person.contactDetails.email        | john-doe@gmail.com                        |
            | respondent.person.dateOfBirth                 | 1990-01-01                                |
            | feeStatuses.0.paymentReference                | PAY-001                                   |
            | feeStatuses.0.paymentStatus                   | PAID                                      |
            | feeStatuses.0.statusDate                      | todayiso                                  |
            | hasOffsiteFee                                 | false                                     |
            | caseReference                                 | CASE-001                                  |
            | accountNumber                                 | ACC-{RANDOM}                              |
            | notes                                         | Standard applicant with person respondent |
            | lodgementDate                                 | todayiso                                  |
            | officials.0.title                             | Mr                                        |
            | officials.0.surname                           | Smith                                     |
            | officials.0.forename                          | John                                      |
            | officials.0.type                              | MAGISTRATE                                |
            | officials.1.title                             | Mrs                                       |
            | officials.1.surname                           | Brown                                     |
            | officials.1.forename                          | Sarah                                     |
            | officials.1.type                              | MAGISTRATE                                |
            | officials.2.title                             | Ms                                        |
            | officials.2.surname                           | Patel                                     |
            | officials.2.forename                          | Anita                                     |
            | officials.2.type                              | MAGISTRATE                                |
            | officials.3.title                             | Mr                                        |
            | officials.3.surname                           | Miller                                    |
            | officials.3.forename                          | Peter                                     |
            | officials.3.type                              | CLERK                                     |
        Then User Verify Response Status Code Should Be "201"
        Then User Stores Response Body Property "id" As "entryId1"
        # Entry 2 - Person applicant + Organisation respondent
        When User Makes POST API Request To "/application-lists/:listId/entries" With Object Builder:
            | standardApplicantCode                               | null                                          |
            | applicationCode                                     | RE99002                                       |
            | applicant.person.name.title                         | Mrs                                           |
            | applicant.person.name.lastName                      | Johnson {SCENARIO_ID}                         |
            | applicant.person.name.firstName                     | Sarah                                         |
            | applicant.person.name.middleName                    | Louise                                        |
            | applicant.person.contactDetails.addressLine1        | 20 High Street                                |
            | applicant.person.contactDetails.addressLine2        | Manchester                                    |
            | applicant.person.contactDetails.addressLine3        | Greater Manchester                            |
            | applicant.person.contactDetails.addressLine4        | England                                       |
            | applicant.person.contactDetails.addressLine5        | United Kingdom                                |
            | applicant.person.contactDetails.postcode            | M1 1AA                                        |
            | applicant.person.contactDetails.phone               | 0161 123456                                   |
            | applicant.person.contactDetails.mobile              | 07987654321                                   |
            | applicant.person.contactDetails.email               | sarah.johnson@example.com                     |
            | respondent.organisation.name                        | Finance Corp LTD {SCENARIO_ID}                |
            | respondent.organisation.contactDetails.addressLine1 | 30 Park Lane                                  |
            | respondent.organisation.contactDetails.addressLine2 | Birmingham                                    |
            | respondent.organisation.contactDetails.addressLine3 | West Midlands                                 |
            | respondent.organisation.contactDetails.addressLine4 | England                                       |
            | respondent.organisation.contactDetails.addressLine5 | United Kingdom                                |
            | respondent.organisation.contactDetails.postcode     | B1 1AA                                        |
            | respondent.organisation.contactDetails.phone        | 0121 456789                                   |
            | respondent.organisation.contactDetails.mobile       | 07812345678                                   |
            | respondent.organisation.contactDetails.email        | info@financecorp.com                          |
            | wordingFields.0.key                                 | Premises Address                              |
            | wordingFields.0.value                               | 5000                                          |
            | feeStatuses.0.paymentStatus                         | DUE                                           |
            | feeStatuses.0.statusDate                            | todayiso                                      |
            | hasOffsiteFee                                       | false                                         |
            | caseReference                                       | CASE-002                                      |
            | accountNumber                                       | ACC-{RANDOM}                                  |
            | notes                                               | Person applicant with organisation respondent |
            | lodgementDate                                       | todayiso                                      |
            | officials.0.title                                   | Mr                                            |
            | officials.0.surname                                 | Smith                                         |
            | officials.0.forename                                | John                                          |
            | officials.0.type                                    | MAGISTRATE                                    |
            | officials.1.title                                   | Mrs                                           |
            | officials.1.surname                                 | Brown                                         |
            | officials.1.forename                                | Sarah                                         |
            | officials.1.type                                    | MAGISTRATE                                    |
            | officials.2.title                                   | Ms                                            |
            | officials.2.surname                                 | Patel                                         |
            | officials.2.forename                                | Anita                                         |
            | officials.2.type                                    | MAGISTRATE                                    |
            | officials.3.title                                   | Mr                                            |
            | officials.3.surname                                 | Miller                                        |
            | officials.3.forename                                | Peter                                         |
            | officials.3.type                                    | CLERK                                         |
        Then User Verify Response Status Code Should Be "201"
        Then User Stores Response Body Property "id" As "entryId2"
        # Entry 3 - Organisation applicant + Person respondent
        When User Makes POST API Request To "/application-lists/:listId/entries" With Object Builder:
            | standardApplicantCode                              | null                                          |
            | applicationCode                                    | MX99006                                       |
            | applicant.organisation.name                        | ACME Industries LTD {SCENARIO_ID}             |
            | applicant.organisation.contactDetails.addressLine1 | 40 Industrial Estate                          |
            | applicant.organisation.contactDetails.addressLine2 | Leeds                                         |
            | applicant.organisation.contactDetails.addressLine3 | West Yorkshire                                |
            | applicant.organisation.contactDetails.addressLine4 | England                                       |
            | applicant.organisation.contactDetails.addressLine5 | United Kingdom                                |
            | applicant.organisation.contactDetails.postcode     | LS1 1AA                                       |
            | applicant.organisation.contactDetails.phone        | 0113 789456                                   |
            | applicant.organisation.contactDetails.mobile       | 07700123456                                   |
            | applicant.organisation.contactDetails.email        | info@acme.com                                 |
            | respondent.person.name.title                       | Ms                                            |
            | respondent.person.name.lastName                    | Williams {SCENARIO_ID}                        |
            | respondent.person.name.firstName                   | Emma                                          |
            | respondent.person.name.middleName                  | Jane                                          |
            | respondent.person.contactDetails.addressLine1      | 50 Oak Avenue                                 |
            | respondent.person.contactDetails.addressLine2      | Cardiff                                       |
            | respondent.person.contactDetails.addressLine3      | South Wales                                   |
            | respondent.person.contactDetails.addressLine4      | Wales                                         |
            | respondent.person.contactDetails.addressLine5      | United Kingdom                                |
            | respondent.person.contactDetails.postcode          | CF1 1AA                                       |
            | respondent.person.contactDetails.phone             | 029 2034 5678                                 |
            | respondent.person.contactDetails.mobile            | 07555123456                                   |
            | respondent.person.contactDetails.email             | emma.williams@example.com                     |
            | respondent.person.dateOfBirth                      | 1985-05-15                                    |
            | wordingFields.0.key                                | Describe Seized Food                          |
            | wordingFields.0.value                              | Sample goods batch 123                        |
            | feeStatuses.0.paymentReference                     | PAY-003                                       |
            | feeStatuses.0.paymentStatus                        | PAID                                          |
            | feeStatuses.0.statusDate                           | todayiso                                      |
            | hasOffsiteFee                                      | true                                          |
            | caseReference                                      | CASE-003                                      |
            | accountNumber                                      | ACC-{RANDOM}                                  |
            | notes                                              | Organisation applicant with person respondent |
            | lodgementDate                                      | todayiso                                      |
            | officials.0.title                                  | Mr                                            |
            | officials.0.surname                                | Smith                                         |
            | officials.0.forename                               | John                                          |
            | officials.0.type                                   | MAGISTRATE                                    |
            | officials.1.title                                  | Mrs                                           |
            | officials.1.surname                                | Brown                                         |
            | officials.1.forename                               | Sarah                                         |
            | officials.1.type                                   | MAGISTRATE                                    |
            | officials.2.title                                  | Ms                                            |
            | officials.2.surname                                | Patel                                         |
            | officials.2.forename                               | Anita                                         |
            | officials.2.type                                   | MAGISTRATE                                    |
            | officials.3.title                                  | Mr                                            |
            | officials.3.surname                                | Miller                                        |
            | officials.3.forename                               | Peter                                         |
            | officials.3.type                                   | CLERK                                         |
        Then User Verify Response Status Code Should Be "201"
        Then User Stores Response Body Property "id" As "entryId3"
        # UI: Verify limit of 2000 rows for action Bulk Result Selected
        When User Signs In With Microsoft SSO As "<User>"
        Then User Clicks On The Link Using Exact Text Match "Applications"
        Then User Sees Title of Page Contains "Applications"
        Then User Verify The Page URL Contains "/applications"
        When User Searches Applications With:
            | Date | CourtSearch | Court | Applicant organisation | Applicant surname | Respondent organisation | Respondent surname | Select application status | Respondent post code | CJASearch | Criminal justice area | Other location description | Standard applicant code | Account reference | Application title |
            |      |             |       |                        |                   |                         |                    | OPEN                      |                      |           |                       |                            |                         |                   |                   |
        When User Checks The Select All Checkbox In Table "Application list entries"
        When User Clicks "Actions" Then "Result selected" From Caption Menu In Table "Application list entries"
        Then User Sees Validation Error Banner "There is a problem Affected rows exceeds 2000. Please reduce the number of rows selected"
        # UI: Search and Bulk Result Selected
        When User Searches Applications With:
            | Date  | CourtSearch | Court | Applicant organisation | Applicant surname | Respondent organisation | Respondent surname | Select application status | Respondent post code | CJASearch | Criminal justice area | Other location description | Standard applicant code | Account reference | Application title |
            | today |             |       |                        |                   |                         |                    |                           |                      |           |                       |                            |                         | ACC-{RANDOM}      |                   |
        Then User Should See Row In Table "Application list entries" With Values:
            | Date         | Applicant                         | Respondent                     | Application title                                                                                                 | Fee | Resulted | Status |
            | todaydisplay | British Gas Trading Limited       | John Smith {SCENARIO_ID}       | Copy documents                                                                                                    | Yes | No       | OPEN   |
            | todaydisplay | Sarah Johnson {SCENARIO_ID}       | Finance Corp LTD {SCENARIO_ID} | Rights of Entry Warrant - Electricity Operator - Rights of Entry (Gas and Electricity Boards) Act 1954, section 2 | Yes | No       | OPEN   |
            | todaydisplay | ACME Industries LTD {SCENARIO_ID} | Emma Williams {SCENARIO_ID}    | Condemnation of Unfit Food                                                                                        | Yes | No       | OPEN   |
        #    Select all 3 selected applications are un-resulted
        When User Checks The Select All Checkbox In Table "Application list entries"
        When User Starts Listening For Applications Bulk Action Preview
        When User Clicks "Actions" Then "Result selected" From Caption Menu In Table "Application list entries"
        Then User Verifies Applications Bulk Action Preview Request Has:
            | action                  | RESULT_SELECTED |
            | selectionType           | FILTER          |
            | filter.accountReference | ACC-{RANDOM}    |
        Then User Sees Title of Page Contains "Result applications"
        Then User See "Result applications" On The Page
        # Verify all 3 selected rows appear on the result page
        Then User Should See Row In Table "Application(s) to result" With Values:
            | Date         | Applicant                         | Respondent                     | Application title                                                                                                 |
            | todaydisplay | British Gas Trading Limited       | John Smith {SCENARIO_ID}       | Copy documents                                                                                                    |
            | todaydisplay | Sarah Johnson {SCENARIO_ID}       | Finance Corp LTD {SCENARIO_ID} | Rights of Entry Warrant - Electricity Operator - Rights of Entry (Gas and Electricity Boards) Act 1954, section 2 |
            | todaydisplay | ACME Industries LTD {SCENARIO_ID} | Emma Williams {SCENARIO_ID}    | Condemnation of Unfit Food                                                                                        |
        Then User Should See The Button "Save changes" Is Disabled
        Then User Selects " " From The Textbox "Result code" Autocomplete By Typing "noresult"
        Then User Verifies "No results found" Is Visible Under The "Result code" Textbox
        # Apply RTC with wording validation, then remove it
        Then User Selects "RTC - Refer to Court" From The Textbox "Result code" Autocomplete By Typing "RTC"
        Then User Should See Summary Card With Title "RTC - Refer to Court"
        Then User Should See Tag "Pending" In Summary Card "RTC - Refer to Court"
        Then User Should See The Link "Remove" In Summary Card "RTC - Refer to Court"
        Then User Clicks The Link "Remove" In Summary Card "RTC - Refer to Court"
        Then User Selects "RTC - Refer to Court" From The Textbox "Result code" Autocomplete By Typing "RTC"
        Then User Should See "Wording" In Summary Card "RTC - Refer to Court"
        Then User Should See "Referred for full court hearing on" In Summary Card "RTC - Refer to Court"
        When User Clicks On The "Save changes" Button
        Then User Sees Validation Error Banner "There is a problem Enter a value for “Date” in the result wording section Enter a value for “Courthouse” in the result wording section"
        Then User Verifies The "RTC - Refer to Court" Summary Card Has Textbox With Placeholder "Enter a Date" And Enters "01/04/2026"
        When User Clicks On The "Save changes" Button
        Then User Sees Validation Error Banner "There is a problem Enter a value for “Courthouse” in the result wording section"
        Then User Verifies The "RTC - Refer to Court" Summary Card Has Textbox With Placeholder "Enter a Courthouse" And Enters "Bristol Crown Court"
        Then User Selects "PROA - Production Order (to allow access)" From The Textbox "Result code" Autocomplete By Typing "PROA"
        Then User Should See Summary Card With Title "PROA - Production Order (to allow access)"
        Then User Should See Tag "Pending" In Summary Card "PROA - Production Order (to allow access)"
        Then User Should See The Link "Remove" In Summary Card "PROA - Production Order (to allow access)"
        Then User Should See "Wording" In Summary Card "PROA - Production Order (to allow access)"
        Then User Should See "Production Order made for access to be allowed to material within" In Summary Card "PROA - Production Order (to allow access)"
        Then User Verifies The "PROA - Production Order (to allow access)" Summary Card Has Textbox With Placeholder "Enter a Number of days" And Enters "30"
        Then User Selects "COST - Costs granted" From The Textbox "Result code" Autocomplete By Typing "COST"
        Then User Should See Summary Card With Title "COST - Costs granted"
        Then User Should See Tag "Pending" In Summary Card "COST - Costs granted"
        Then User Should See The Link "Remove" In Summary Card "COST - Costs granted"
        Then User Should See "Wording" In Summary Card "COST - Costs granted"
        Then User Should See "Application for costs granted in the sum of" In Summary Card "COST - Costs granted"
        Then User Verifies The "COST - Costs granted" Summary Card Has Textbox With Placeholder "Enter a Amount of costs" And Enters "500"
        When User Starts Listening For Bulk Result Submission
        When User Clicks On The "Save changes" Button
        Then User Sees Success Banner "Result codes applied successfully" Containing "Result code(s) 'RTC, PROA, COST' applied successfully to application(s)"
        # Result Wording - Timestamp - RTC
        Then User Should See Tag "Existing" In Summary Card "RTC - Refer to Court"
        Then User Stores Updated Date Time For Result "RTC" From Bulk Result Submission As "proaUpdatedDateTimeRTC"
        Then User Verifies The Local Updated Date And Time In Summary Card "RTC - Refer to Court" From Alias "proaUpdatedDateTimeRTC"
        # Result Wording - Timestamp - PROA
        Then User Should See Tag "Existing" In Summary Card "PROA - Production Order (to allow access)"
        Then User Stores Updated Date Time For Result "PROA" From Bulk Result Submission As "proaUpdatedDateTimePROA"
        Then User Verifies The Local Updated Date And Time In Summary Card "PROA - Production Order (to allow access)" From Alias "proaUpdatedDateTimePROA"
        # Result Wording - Timestamp - COST
        Then User Should See Tag "Existing" In Summary Card "COST - Costs granted"
        Then User Stores Updated Date Time For Result "COST" From Bulk Result Submission As "proaUpdatedDateTimeCOST"
        Then User Verifies The Local Updated Date And Time In Summary Card "COST - Costs granted" From Alias "proaUpdatedDateTimeCOST"
        # Back to Applications Search Page
        Then User Clicks On The Breadcrumb Link "Applications"
        Then User Sees Title of Page Contains "Applications"
        Then User Should See Row In Table "Application list entries" With Values:
            | Date         | Applicant                         | Respondent                     | Application title                                                                                                 | Fee | Resulted | Status |
            | todaydisplay | British Gas Trading Limited       | John Smith {SCENARIO_ID}       | Copy documents                                                                                                    | Yes | Yes      | OPEN   |
            | todaydisplay | Sarah Johnson {SCENARIO_ID}       | Finance Corp LTD {SCENARIO_ID} | Rights of Entry Warrant - Electricity Operator - Rights of Entry (Gas and Electricity Boards) Act 1954, section 2 | Yes | Yes      | OPEN   |
            | todaydisplay | ACME Industries LTD {SCENARIO_ID} | Emma Williams {SCENARIO_ID}    | Condemnation of Unfit Food                                                                                        | Yes | Yes      | OPEN   |
        When User Clicks "Open" Link In Row Of Table "Application list entries" With:
            | Applicant                   | Respondent               |
            | British Gas Trading Limited | John Smith {SCENARIO_ID} |
        Then User Sees Title of Page Contains "Applications list entry update"
        Then User Sees Page Heading "Applications list entry update"
        Then User Should See Tag "Existing" In Summary Card "RTC - Refer to Court"
        Then User Should See Tag "Existing" In Summary Card "PROA - Production Order (to allow access)"
        Then User Should See Tag "Existing" In Summary Card "COST - Costs granted"
        Then User Clicks On The Breadcrumb Link "Applications"
        When User Clicks "Open" Link In Row Of Table "Application list entries" With:
            | Applicant                   | Respondent                     |
            | Sarah Johnson {SCENARIO_ID} | Finance Corp LTD {SCENARIO_ID} |
        Then User Sees Page Heading "Applications list entry update"
        Then User Should See Tag "Existing" In Summary Card "RTC - Refer to Court"
        Then User Should See Tag "Existing" In Summary Card "PROA - Production Order (to allow access)"
        Then User Should See Tag "Existing" In Summary Card "COST - Costs granted"
        Then User Clicks On The Breadcrumb Link "Applications"
        When User Clicks "Open" Link In Row Of Table "Application list entries" With:
            | Applicant                         | Respondent                  |
            | ACME Industries LTD {SCENARIO_ID} | Emma Williams {SCENARIO_ID} |
        Then User Sees Page Heading "Applications list entry update"
        Then User Should See Tag "Existing" In Summary Card "RTC - Refer to Court"
        Then User Should See Tag "Existing" In Summary Card "PROA - Production Order (to allow access)"
        Then User Should See Tag "Existing" In Summary Card "COST - Costs granted"
        Then User Clicks On The Breadcrumb Link "Applications"
        # Select all 3 selected applications are resulted
        When User Checks The Select All Checkbox In Table "Application list entries"
        When User Clicks "Actions" Then "Result selected" From Caption Menu In Table "Application list entries"
        Then User Sees Validation Error Banner "There is a problem You can only result open and unresulted application(s)"
        # add one more ALE with different data for mix of resulted and unresulted applications
        When User Makes POST API Request To "/application-lists/:listId/entries" With Object Builder:
            | standardApplicantCode                         | BGAS                                      |
            | applicationCode                               | AD99004                                   |
            | respondent.person.name.title                  | Mr                                        |
            | respondent.person.name.lastName               | Peter {SCENARIO_ID}                       |
            | respondent.person.name.firstName              | Ronald                                    |
            | respondent.person.name.middleName             | George                                    |
            | respondent.person.contactDetails.addressLine1 | 10 Downing Street                         |
            | respondent.person.contactDetails.addressLine2 | Westminster                               |
            | respondent.person.contactDetails.addressLine3 | London                                    |
            | respondent.person.contactDetails.addressLine4 | Greater London                            |
            | respondent.person.contactDetails.addressLine5 | United Kingdom                            |
            | respondent.person.contactDetails.postcode     | SW1A 2AA                                  |
            | respondent.person.contactDetails.phone        | 01225 123456                              |
            | respondent.person.contactDetails.mobile       | 07123456789                               |
            | respondent.person.contactDetails.email        | ronald.george@example.com                 |
            | feeStatuses.0.paymentReference                | PAY-004                                   |
            | feeStatuses.0.paymentStatus                   | PAID                                      |
            | feeStatuses.0.statusDate                      | todayiso                                  |
            | hasOffsiteFee                                 | false                                     |
            | caseReference                                 | CASE-004                                  |
            | accountNumber                                 | ACC-{RANDOM}                              |
            | notes                                         | Standard applicant with person respondent |
            | lodgementDate                                 | todayiso                                  |
            | officials.0.title                             | Mr                                        |
            | officials.0.surname                           | Smith                                     |
            | officials.0.forename                          | John                                      |
            | officials.0.type                              | MAGISTRATE                                |
            | officials.1.title                             | Mrs                                       |
            | officials.1.surname                           | Brown                                     |
            | officials.1.forename                          | Sarah                                     |
            | officials.1.type                              | MAGISTRATE                                |
            | officials.2.title                             | Ms                                        |
            | officials.2.surname                           | Patel                                     |
            | officials.2.forename                          | Anita                                     |
            | officials.2.type                              | MAGISTRATE                                |
            | officials.3.title                             | Mr                                        |
            | officials.3.surname                           | Miller                                    |
            | officials.3.forename                          | Peter                                     |
            | officials.3.type                              | CLERK                                     |
        Then User Verify Response Status Code Should Be "201"
        Then User Stores Response Body Property "id" As "entryId4"
        When User Searches Applications With:
            | Date  | CourtSearch | Court | Applicant organisation | Applicant surname | Respondent organisation | Respondent surname | Select application status | Respondent post code | CJASearch | Criminal justice area | Other location description | Standard applicant code | Account reference | Application title |
            | today |             |       |                        |                   |                         |                    |                           |                      |           |                       |                            |                         | ACC-{RANDOM}      |                   |
        Then User Should See Row In Table "Application list entries" With Values:
            | Date         | Applicant                         | Respondent                     | Application title                                                                                                 | Fee | Resulted | Status |
            | todaydisplay | British Gas Trading Limited       | John Smith {SCENARIO_ID}       | Copy documents                                                                                                    | Yes | Yes      | OPEN   |
            | todaydisplay | Sarah Johnson {SCENARIO_ID}       | Finance Corp LTD {SCENARIO_ID} | Rights of Entry Warrant - Electricity Operator - Rights of Entry (Gas and Electricity Boards) Act 1954, section 2 | Yes | Yes      | OPEN   |
            | todaydisplay | ACME Industries LTD {SCENARIO_ID} | Emma Williams {SCENARIO_ID}    | Condemnation of Unfit Food                                                                                        | Yes | Yes      | OPEN   |
            | todaydisplay | British Gas Trading Limited       | Ronald Peter {SCENARIO_ID}     | Certificate of Satisfaction                                                                                       | Yes | No       | OPEN   |
        When User Checks The Select All Checkbox In Table "Application list entries"
        When User Starts Listening For Applications Bulk Action Preview
        When User Clicks "Actions" Then "Result selected" From Caption Menu In Table "Application list entries"
        Then User Verifies Applications Bulk Action Preview Request Has:
            | action                  | RESULT_SELECTED |
            | selectionType           | FILTER          |
            | filter.accountReference | ACC-{RANDOM}    |
        Then User Sees Title of Page Contains "Result applications"
        Then User See "Result applications" On The Page
        Then User Sees Warning Alert "Application(s) which are closed or have already been resulted have been removed from the selection"
        # Verify only the un-resulted application appears on the result page
        Then User Should See Row In Table "Application(s) to result" With Values:
            | Date         | Applicant                   | Respondent                 | Application title           |
            | todaydisplay | British Gas Trading Limited | Ronald Peter {SCENARIO_ID} | Certificate of Satisfaction |
        Then User Should See The Button "Save changes" Is Disabled
        Then User Selects "COST - Costs granted" From The Textbox "Result code" Autocomplete By Typing "COST"
        Then User Should See Summary Card With Title "COST - Costs granted"
        Then User Should See Tag "Pending" In Summary Card "COST - Costs granted"
        Then User Should See The Link "Remove" In Summary Card "COST - Costs granted"
        Then User Should See "Wording" In Summary Card "COST - Costs granted"
        Then User Should See "Application for costs granted in the sum of" In Summary Card "COST - Costs granted"
        Then User Verifies The "COST - Costs granted" Summary Card Has Textbox With Placeholder "Enter a Amount of costs" And Enters "1000"
        When User Starts Listening For Bulk Result Submission
        When User Clicks On The "Save changes" Button
        Then User Sees Success Banner "Result codes applied successfully" Containing "Result code(s) 'COST' applied successfully to application(s)"
        Then User Should See Tag "Existing" In Summary Card "COST - Costs granted"
        # Result Wording - Timestamp
        Then User Stores Updated Date Time For Result "COST" From Bulk Result Submission As "proaUpdatedDateTime"
        Then User Verifies The Local Updated Date And Time In Summary Card "COST - Costs granted" From Alias "proaUpdatedDateTime"
        # Back to Applications Search Page
        Then User Clicks On The Breadcrumb Link "Applications"
        Then User Should See Row In Table "Application list entries" With Values:
            | Date         | Applicant                         | Respondent                     | Application title                                                                                                 | Fee | Resulted | Status |
            | todaydisplay | British Gas Trading Limited       | Ronald Peter {SCENARIO_ID}     | Certificate of Satisfaction                                                                                       | Yes | Yes      | OPEN   |
            | todaydisplay | British Gas Trading Limited       | John Smith {SCENARIO_ID}       | Copy documents                                                                                                    | Yes | Yes      | OPEN   |
            | todaydisplay | Sarah Johnson {SCENARIO_ID}       | Finance Corp LTD {SCENARIO_ID} | Rights of Entry Warrant - Electricity Operator - Rights of Entry (Gas and Electricity Boards) Act 1954, section 2 | Yes | Yes      | OPEN   |
            | todaydisplay | ACME Industries LTD {SCENARIO_ID} | Emma Williams {SCENARIO_ID}    | Condemnation of Unfit Food                                                                                        | Yes | Yes      | OPEN   |
        # Application List Cleanup
        When User Makes DELETE API Request To "/application-lists/:listId"
        Then User Verify Response Status Code Should Be "204"

        Examples:
            | User  |
            | user1 |

    @regression @applicationListEntry @ARCPOC-222 @ARCPOC-1335 @ARCPOC-1567 @ARCPOC-1769 @ARCPOC-1971
    Scenario Outline: Verify Validation Error Message For Closed Applications Bulk Result Selected
        When User Signs In With Microsoft SSO As "user1"
        Then User Clicks On The Link Using Exact Text Match "Applications"
        Then User Verify The Page URL Contains "/applications"
        Then User Sees Title of Page Contains "Applications"
        When User Searches Applications With:
            | Date | CourtSearch | Court | Applicant organisation | Applicant surname | Respondent organisation | Respondent surname | Select application status | Respondent post code | CJASearch | Criminal justice area | Other location description | Standard applicant code | Account reference | Application title |
            |      |             |       |                        |                   |                         |                    | Closed                    |                      |           |                       |                            |                         |                   |                   |
        Then User Should See Table "<TableName>" Header "Status" Is Not Sortable
        Then User Should See Table "<TableName>" Has Sortable Headers "Date, Applicant, Respondent, Application title, Fee, Resulted"
        And User Should See Table "<TableName>" Header "Actions" Is Not Sortable
        When User Checks The Checkbox In Row 1 Of Table "<TableName>"
        When User Clicks "Actions" Then "Result selected" From Caption Menu In Table "Entries"
        Then User Sees Validation Error Banner "There is a problem You can only result open application(s)"

        Examples:
            | TableName                |
            | Application list entries |
