Feature: Applications Search

    @regression @applicationListEntry @ARCPOC-222 @ARCPOC-442 @ARCPOC-1086 @ARCPOC-1811 @ARCPOC-1971
    Scenario: Verify components on applications list entry (ALE) search page
        When User Signs In With Microsoft SSO As "user1"
        Then User Clicks On The Link Using Exact Text Match "Applications"
        Then User Sees Title of Page Contains "Applications"
        Then User Verify The Page URL Contains "/applications"
        Then User Should See The Date Field "List date"
        Then User Sees Text "For example, 27 3 2007" In "List date" Field
        Then User Should See The Textbox "Court"
        Then User Should See The Textbox "Applicant organisation"
        Then User Should See The Textbox "Applicant surname"
        Then User Should See The Textbox "Respondent organisation"
        Then User Should See The Textbox "Respondent surname"
        Then User Should See The Dropdown "Select application status"
        Then User Should See The Accordion "Advanced search"
        When User Toggles The Accordion "Advanced search"
        Then User Should See The Textbox "Respondent post code"
        Then User Should See The Textbox "Criminal justice area"
        Then User Should See The Textbox "Other location description"
        Then User Should See The Textbox "Standard applicant code"
        Then User Should See The Textbox "Account reference"
        Then User Should See The Textbox "Application title"
        Then User Should See The Button "Search"
        Then User Should See The Button "Clear search"

    @regression @applicationListEntry @ARCPOC-222 @ARCPOC-442 @ARCPOC-1052 @ARCPOC-1971
    Scenario Outline: Verify applications list entry table shows empty state with no results
        When User Signs In With Microsoft SSO As "<User>"
        Then User Clicks On The Link Using Exact Text Match "Applications"
        Then User Sees Title of Page Contains "Applications"
        Then User Verify The Page URL Contains "/applications"
        When User Searches Applications With:
            | Date         | CourtSearch | Court | Applicant organisation | Applicant surname | Respondent organisation | Respondent surname | Select application status | Respondent post code | Criminal justice area | Other location description | Standard applicant code | Account reference | Application title |
            | <SearchDate> |             |       |                        |                   |                         |                    |                           |                      |                       |                            |                         |                   |                   |
        Then User Sees Notification Banner "<NotificationMessage>"
        Then User See "No results found." On The Page
        Examples:
            | User  | SearchDate | NotificationMessage                                               |
            | user1 | 15/08/2023 | Important No application list entries found Try different filters |

    @regression @core @ARCPOC-222 @ARCPOC-442 @ARCPOC-1052 @ARCPOC-1076 @ARCPOC-1437 @ARCPOC-1445 @ARCPOC-1771 @ARCPOC-1748 @ARCPOC-1822 @ARCPOC-1769 @ARCPOC-1971
    Scenario Outline: Verify Search application list entries are listed in the table on ALE search page with Court, Applicant Orgs and Respondent Orgs
        Given User Authenticates Via API As "<User>"
        When User Makes POST API Request To "/application-lists" With Body:
            | date     | time           | status | description                                  | durationHours | durationMinutes | courtLocationCode |
            | todayiso | timenowhhmm-2h | OPEN   | Applications to review at Test_{SCENARIO_ID} | 2             | 22              | LCCC0035          |
        Then User Verify Response Status Code Should Be "201"
        Then User Stores Response Body Property "id" As "listId"
        When User Makes POST API Request To "/application-lists/:listId/entries" With Object Builder:
            | standardApplicantCode                               | null                                |
            | applicationCode                                     | AP99001                             |
            | applicant.organisation.name                         | Applicant Industries {SCENARIO_ID}  |
            | applicant.organisation.contactDetails.addressLine1  | {SCENARIO_ID} King Street           |
            | applicant.organisation.contactDetails.addressLine2  | Westminster                         |
            | applicant.organisation.contactDetails.addressLine3  | London                              |
            | applicant.organisation.contactDetails.addressLine4  | Greater London                      |
            | applicant.organisation.contactDetails.addressLine5  | United Kingdom                      |
            | applicant.organisation.contactDetails.postcode      | SW1A 1AA                            |
            | applicant.organisation.contactDetails.phone         | 0203{RANDOM}                        |
            | applicant.organisation.contactDetails.mobile        | 07123{RANDOM}                       |
            | applicant.organisation.contactDetails.email         | applicant{SCENARIO_ID}@example.com  |
            | respondent.organisation.name                        | Respondent Industries {SCENARIO_ID} |
            | respondent.organisation.contactDetails.addressLine1 | {SCENARIO_ID} Market Road           |
            | respondent.organisation.contactDetails.addressLine2 | Bristol                             |
            | respondent.organisation.contactDetails.addressLine3 | Avon                                |
            | respondent.organisation.contactDetails.addressLine4 | United Kingdom                      |
            | respondent.organisation.contactDetails.postcode     | BS15 5AA                            |
            | respondent.organisation.contactDetails.phone        | 0117{RANDOM}                        |
            | respondent.organisation.contactDetails.mobile       | 07984{RANDOM}                       |
            | respondent.organisation.contactDetails.email        | respondent{SCENARIO_ID}@example.com |
            | wordingFields.0.key                                 | Date of Hearing                     |
            | wordingFields.0.value                               | {SCENARIO_ID}                       |
            | hasOffsiteFee                                       | false                               |
            | caseReference                                       | CASE-{RANDOM}                       |
            | accountNumber                                       | ACC-{RANDOM}                        |
            | notes                                               | Case noted with ref {SCENARIO_ID}   |
            | lodgementDate                                       | todayiso                            |
            | officials.0.title                                   | Mr                                  |
            | officials.0.surname                                 | Turner {SCENARIO_ID}                |
            | officials.0.forename                                | Graham                              |
            | officials.0.type                                    | MAGISTRATE                          |
            | officials.1.title                                   | Ms                                  |
            | officials.1.surname                                 | Hayes {SCENARIO_ID}                 |
            | officials.1.forename                                | Laura                               |
            | officials.1.type                                    | MAGISTRATE                          |
            | officials.2.title                                   | Mr                                  |
            | officials.2.surname                                 | Miller {SCENARIO_ID}                |
            | officials.2.forename                                | Peter                               |
            | officials.2.type                                    | CLERK                               |
            | officials.3.title                                   | Ms                                  |
            | officials.3.surname                                 | Patel {SCENARIO_ID}                 |
            | officials.3.forename                                | Anita                               |
            | officials.3.type                                    | MAGISTRATE                          |
        Then User Verify Response Status Code Should Be "201"
        When User Signs In With Microsoft SSO As "<User>"
        Then User Clicks On The Link Using Exact Text Match "Applications"
        Then User Sees Title of Page Contains "Applications"
        And User Verify The Page URL Contains "/applications"
        When User Searches Applications With:
            | Date         | CourtSearch   | Court   | Applicant organisation | Applicant surname  | Respondent organisation | Respondent surname  | Select application status | Respondent post code | CJASearch   | Criminal justice area | Other location description | Standard applicant code | Account reference  | Application title |
            | <SearchDate> | <CourtSearch> | <Court> | <ApplicantOrg>         | <ApplicantSurname> | <RespondentOrg>         | <RespondentSurname> | <SelectStatus>            | <RespondentPostcode> | <CJASearch> | <CJA>                 | <OtherLocation>            | <ApplicantCode>         | <AccountReference> |                   |

        Then User Should See Table "<TableName>" Has Sortable Headers "Applicant, Respondent, Application title, Fee, Resulted, Status"
        And User Should See Table "<TableName>" Header "Date" Is Not Sortable
        And User Should See Table "<TableName>" Header "Actions" Is Not Sortable
        And User Should See Row In Table "<TableName>" With Values:
            | Date          | Applicant   | Respondent   | Application title  | Fee   | Resulted   | Status   |
            | <DisplayDate> | <Applicant> | <Respondent> | <ApplicationTitle> | <Fee> | <Resulted> | <Status> |

        When User Clicks "Open" Link In Row Of Table "<TableName>" With:
            | Date          | Applicant   | Respondent   | Application title  | Fee   | Resulted   | Status   |
            | <DisplayDate> | <Applicant> | <Respondent> | <ApplicationTitle> | <Fee> | <Resulted> | <Status> |
        Then User Sees Title of Page Contains "Applications list entry update"
        Then User Sees Page Heading "Applications list entry update"
        Then User Clicks On The Breadcrumb Link "Applications"
        Then User Should See Table "<TableName>" Has Sortable Headers "Applicant, Respondent, Application title, Fee, Resulted, Status"
        And User Should See Table "<TableName>" Header "Date" Is Not Sortable
        Examples:
            | User  | SearchDate | CourtSearch | Court                             | ApplicantOrg                       | ApplicantSurname | RespondentOrg | RespondentSurname | SelectStatus | RespondentPostcode | CJASearch | CJA | OtherLocation | ApplicantCode | AccountReference | TableName                | DisplayDate  | Applicant                          | Respondent                          | ApplicationTitle      | Fee | Resulted | Status |
            | user1 | today      | LCCC0035    | Leeds Combined Court Centre Set 4 | Applicant Industries {SCENARIO_ID} |                  |               |                   |              |                    |           |     |               |               |                  | Application list entries | todaydisplay | Applicant Industries {SCENARIO_ID} | Respondent Industries {SCENARIO_ID} | Appeal to Crown Court | No  | No       | OPEN   |

    @regression @applicationListEntry @ARCPOC-222 @ARCPOC-442 @ARCPOC-1052 @ARCPOC-1076 @ARCPOC-1343 @ARCPOC-1437 @ARCPOC-1445 @ARCPOC-1771 @ARCPOC-1769 @ARCPOC-1971
    Scenario Outline: Verify Search application list entries are listed in the table on ALE search page with Other Location and CJA, Applicant Person and Respondent Person
        Given User Authenticates Via API As "<User>"
        When User Makes POST API Request To "/application-lists" With Body:
            | date      | time   | status   | description   | durationHours   | durationMinutes   | otherLocationDescription   | cjaCode     |
            | <Dateiso> | <Time> | <Status> | <Description> | <DurationHours> | <DurationMinutes> | <OtherLocationDescription> | <CJASearch> |
        Then User Verify Response Status Code Should Be "201"
        Then User Stores Response Body Property "id" As "listId"
        When User Makes POST API Request To "/application-lists/:listId/entries" With Object Builder:
            | standardApplicantCode                         | null                                |
            | applicationCode                               | AP99001                             |
            | applicant.person.name.title                   | Mr                                  |
            | applicant.person.name.lastName                | Taylor {SCENARIO_ID}                |
            | applicant.person.name.firstName               | Henry                               |
            | applicant.person.name.middleName              | James                               |
            | applicant.person.contactDetails.addressLine1  | {SCENARIO_ID} King Street           |
            | applicant.person.contactDetails.addressLine2  | Westminster                         |
            | applicant.person.contactDetails.addressLine3  | London                              |
            | applicant.person.contactDetails.addressLine4  | Greater London                      |
            | applicant.person.contactDetails.addressLine5  | United Kingdom                      |
            | applicant.person.contactDetails.postcode      | SW1A 1AA                            |
            | applicant.person.contactDetails.phone         | 0203{RANDOM}                        |
            | applicant.person.contactDetails.mobile        | 07123{RANDOM}                       |
            | applicant.person.contactDetails.email         | applicant{SCENARIO_ID}@example.com  |
            | respondent.person.name.title                  | Ms                                  |
            | respondent.person.name.lastName               | Clark {SCENARIO_ID}                 |
            | respondent.person.name.firstName              | Emily                               |
            | respondent.person.name.middleName             | Rose                                |
            | respondent.person.contactDetails.addressLine1 | {SCENARIO_ID} Market Road           |
            | respondent.person.contactDetails.addressLine2 | Bristol                             |
            | respondent.person.contactDetails.addressLine3 | Avon                                |
            | respondent.person.contactDetails.addressLine4 | United Kingdom                      |
            | respondent.person.contactDetails.postcode     | BS15 5AA                            |
            | respondent.person.contactDetails.phone        | 0117{RANDOM}                        |
            | respondent.person.contactDetails.mobile       | 07984{RANDOM}                       |
            | respondent.person.contactDetails.email        | respondent{SCENARIO_ID}@example.com |
            | respondent.person.dateOfBirth                 | todayiso-25y                        |
            | wordingFields.0.key                           | Date of Hearing                     |
            | wordingFields.0.value                         | {SCENARIO_ID}                       |
            | hasOffsiteFee                                 | false                               |
            | caseReference                                 | CASE-{RANDOM}                       |
            | accountNumber                                 | ACC-{RANDOM}                        |
            | notes                                         | Case noted with ref {SCENARIO_ID}   |
            | lodgementDate                                 | todayiso                            |
            | officials.0.title                             | Mr                                  |
            | officials.0.surname                           | Turner {SCENARIO_ID}                |
            | officials.0.forename                          | Graham                              |
            | officials.0.type                              | MAGISTRATE                          |
            | officials.1.title                             | Ms                                  |
            | officials.1.surname                           | Hayes {SCENARIO_ID}                 |
            | officials.1.forename                          | Laura                               |
            | officials.1.type                              | MAGISTRATE                          |
            | officials.2.title                             | Mr                                  |
            | officials.2.surname                           | Miller {SCENARIO_ID}                |
            | officials.2.forename                          | Peter                               |
            | officials.2.type                              | CLERK                               |
            | officials.3.title                             | Ms                                  |
            | officials.3.surname                           | Patel {SCENARIO_ID}                 |
            | officials.3.forename                          | Anita                               |
            | officials.3.type                              | MAGISTRATE                          |
        Then User Verify Response Status Code Should Be "201"
        When User Signs In With Microsoft SSO As "<User>"
        Then User Clicks On The Link Using Exact Text Match "Applications"
        Then User Sees Title of Page Contains "Applications"
        And User Verify The Page URL Contains "/applications"
        When User Searches Applications With:
            | Date         | CourtSearch   | Court   | Applicant organisation | Applicant surname  | Respondent organisation | Respondent surname  | Select application status | Respondent post code | CJASearch   | Criminal justice area | Other location description | Standard applicant code | Account reference  | Application title |
            | <SearchDate> | <CourtSearch> | <Court> | <ApplicantOrg>         | <ApplicantSurname> | <RespondentOrg>         | <RespondentSurname> | <SelectStatus>            | <RespondentPostcode> | <CJASearch> | <CJA>                 | <OtherLocation>            | <ApplicantCode>         | <AccountReference> |                   |
        Then User Should See Table "<TableName>" Has Sortable Headers "Date, Applicant, Respondent, Application title, Fee, Resulted"
        And User Should See Table "<TableName>" Header "Status" Is Not Sortable
        And User Should See Table "<TableName>" Header "Actions" Is Not Sortable
        And User Should See Row In Table "<TableName>" With Values:
            | Date          | Applicant   | Respondent   | Application title  | Fee   | Resulted   | Status   |
            | <DisplayDate> | <Applicant> | <Respondent> | <ApplicationTitle> | <Fee> | <Resulted> | <Status> |

        When User Clicks "Open" Link In Row Of Table "<TableName>" With:
            | Date          | Applicant   | Respondent   | Application title  | Fee   | Resulted   | Status   |
            | <DisplayDate> | <Applicant> | <Respondent> | <ApplicationTitle> | <Fee> | <Resulted> | <Status> |
        Then User Sees Title of Page Contains "Applications list entry update"
        Then User Sees Page Heading "Applications list entry update"
        Then User Clicks On The Breadcrumb Link "Applications"
        Then User Should See Table "<TableName>" Has Sortable Headers "Date, Applicant, Respondent, Application title, Fee, Resulted"
        And User Should See Table "<TableName>" Header "Status" Is Not Sortable
        Examples:
            | User  | Dateiso  | Time           | Description                                  | DurationHours | DurationMinutes | otherLocationDescription         | SearchDate | CourtSearch | Court | ApplicantOrg | ApplicantSurname     | RespondentOrg | RespondentSurname | SelectStatus | RespondentPostcode | CJASearch | CJA    | OtherLocation | ApplicantCode | AccountReference | TableName                | DisplayDate  | Applicant                  | Respondent                | ApplicationTitle      | Fee | Resulted | Status |
            | user1 | todayiso | timenowhhmm-2h | Applications to review at Test_{SCENARIO_ID} | 1             | 11              | Temporary Courtroom at Town Hall |            |             |       |              | Taylor {SCENARIO_ID} |               |                   | Open         | BS15               | 01        | London |               |               |                  | Application list entries | todaydisplay | Henry Taylor {SCENARIO_ID} | Emily Clark {SCENARIO_ID} | Appeal to Crown Court | No  | No       | OPEN   |

    @regression @applicationListEntry @ARCPOC-222 @ARCPOC-442 @ARCPOC-1083 @ARCPOC-1343 @ARCPOC-1771 @ARCPOC-1971
    Scenario Outline: Verify Validation Error Messages on Application list entry Search Page
        When User Signs In With Microsoft SSO As "user1"
        Then User Clicks On The Link Using Exact Text Match "Applications"
        Then User Sees Title of Page Contains "Applications"
        Then User Verify The Page URL Contains "/applications"
        When User Clicks On The "Search" Button
        Then User Sees Validation Error Banner "There is a problem Invalid search criteria. At least one field must be entered."
        When User Searches Applications With:
            | Date          | CourtSearch | Court | Applicant organisation | Applicant surname | Respondent organisation | Respondent surname | Select application status | Respondent post code | CJASearch | Criminal justice area | Other location description | Standard applicant code | Account reference | Application title |
            | <InvalidDate> |             |       | ACME                   |                   |                         |                    |                           |                      |           |                       |                            |                         |                   |                   |
        Then User Sees Validation Error Banner "There is a problem Enter a valid date"
        When User Clicks On The "Clear search" Button
        Then User Selects "<OptionText>" From The Textbox "Court" Autocomplete By Typing "<InvalidCourt>"
        Then User Verifies "<Info>" Is Visible Under The "Court" Textbox
        When User Clicks On The "Search" Button
        Then User Sees Validation Error Banner "There is a problem Court location not found"
        When User Clicks On The "Clear search" Button
        When User Toggles The Accordion "Advanced search"
        Then User Selects "<OptionText>" From The Textbox "Criminal justice area" Autocomplete By Typing "<InvalidCJA>"
        Then User Verifies "<Info>" Is Visible Under The "Criminal justice area" Textbox
        When User Clicks On The "Search" Button
        Then User Sees Validation Error Banner "There is a problem Criminal justice area not found"
        When User Clicks On The "Clear search" Button
        When User Searches Applications With:
            | Date | CourtSearch | Court | Applicant organisation | Applicant surname | Respondent organisation | Respondent surname | Select application status | Respondent post code | CJASearch | Criminal justice area | Other location description | Standard applicant code | Account reference | Application title |
            |      |             |       |                        |                   |                         |                    |                           | <InvalidPostcode>    |           |                       |                            |                         |                   |                   |

        Then User Sees Notification Banner "Important No application list entries found Try different filters"
        Then User See "No results found." On The Page
        When User Clicks On The "Clear search" Button
        When User Searches Applications With:
            | Date        | CourtSearch | Court | Applicant organisation | Applicant surname | Respondent organisation | Respondent surname | Select application status | Respondent post code | CJASearch | Criminal justice area | Other location description | Standard applicant code | Account reference | Application title |
            | <ValidDate> |             |       | ACME                   |                   |                         | Taylor             | Open                      | <ValidPostcode>      |           |                       |                            |                         |                   |                   |
        Then User Sees Notification Banner "Important No application list entries found Try different filters"
        Then User See "No results found." On The Page
        Examples:
            | InvalidDate | ValidDate  | InvalidCourt | InvalidCJA | InvalidPostcode | ValidPostcode | OptionText | SearchText | Info             |
            | 31/13/2048  | 12/01/2025 | InvalidCourt | InvalidCJA | ABC123          | AB1 2CD       |            | Cardiff    | No results found |

    @regression @applicationListEntry @ARCPOC-222 @ARCPOC-442 @ARCPOC-1368 @ARCPOC-1769 @ARCPOC-1971
    Scenario: Verify Applications List Entry table sorting functionality
        When User Signs In With Microsoft SSO As "user1"
        Then User Clicks On The Link Using Exact Text Match "Applications"
        Then User Sees Title of Page Contains "Applications"
        Then User Verify The Page URL Contains "/applications"
        # Search to get table with data
        Then User Selects "Closed" In The "Select application status" Dropdown
        When User Clicks On The "Search" Button
        Then User Should See The Table "Application list entries"
        Then User Should See Table "Application list entries" Has Sortable Headers "Date, Applicant, Respondent, Application title, Fee, Resulted"
        And User Should See Table "Application list entries" Header "Status" Is Not Sortable
        # Verify default sort order
        Then User Should See Table "Application list entries" Header "Date" Has Sort Order "descending"
        Then User Should See Table "Application list entries" Header "Applicant" Has Sort Order "none"
        Then User Should See Table "Application list entries" Header "Respondent" Has Sort Order "none"
        Then User Should See Table "Application list entries" Header "Application title" Has Sort Order "none"
        Then User Should See Table "Application list entries" Header "Fee" Has Sort Order "none"
        Then User Should See Table "Application list entries" Header "Resulted" Has Sort Order "none"
        Then User Should See Table "Application list entries" Header "Status" Is Not Sortable
        # Test Date column
        When User Clicks On Table Header "Date" In Table "Application list entries"
        Then User Should See Table "Application list entries" Header "Date" Has Sort Order "ascending"
        When User Clicks On Table Header "Date" In Table "Application list entries"
        Then User Should See Table "Application list entries" Header "Date" Has Sort Order "descending"
        # Test Applicant column
        When User Clicks On Table Header "Applicant" In Table "Application list entries"
        Then User Should See Table "Application list entries" Header "Applicant" Has Sort Order "ascending"
        When User Clicks On Table Header "Applicant" In Table "Application list entries"
        Then User Should See Table "Application list entries" Header "Applicant" Has Sort Order "descending"
        # Test Respondent column
        When User Clicks On Table Header "Respondent" In Table "Application list entries"
        Then User Should See Table "Application list entries" Header "Respondent" Has Sort Order "ascending"
        When User Clicks On Table Header "Respondent" In Table "Application list entries"
        Then User Should See Table "Application list entries" Header "Respondent" Has Sort Order "descending"
        # Test Application title column
        When User Clicks On Table Header "Application title" In Table "Application list entries"
        Then User Should See Table "Application list entries" Header "Application title" Has Sort Order "ascending"
        When User Clicks On Table Header "Application title" In Table "Application list entries"
        Then User Should See Table "Application list entries" Header "Application title" Has Sort Order "descending"
        # Test Fee column
        When User Clicks On Table Header "Fee" In Table "Application list entries"
        Then User Should See Table "Application list entries" Header "Fee" Has Sort Order "ascending"
        When User Clicks On Table Header "Fee" In Table "Application list entries"
        Then User Should See Table "Application list entries" Header "Fee" Has Sort Order "descending"
        # Test Resulted column
        When User Clicks On Table Header "Resulted" In Table "Application list entries"
        Then User Should See Table "Application list entries" Header "Resulted" Has Sort Order "ascending"
        When User Clicks On Table Header "Resulted" In Table "Application list entries"
        Then User Should See Table "Application list entries" Header "Resulted" Has Sort Order "descending"
        # Status is fixed by the applied filter
        Then User Should See Table "Application list entries" Header "Status" Is Not Sortable

    @regression @applicationListEntry @ARCPOC-1811 @ARCPOC-1868 @ARCPOC-1971 @ARCPOC-1998
    Scenario: Search By Application Title; Search By Standard Applicant Code - results found
        When User Signs In With Microsoft SSO As "user1"
        Then User Clicks On The Link Using Exact Text Match "Applications"
        Then User Sees Title of Page Contains "Applications"
        Then User Verify The Page URL Contains "/applications"
        When User Toggles The Accordion "Advanced search"
        # Search By Application Title
        Then User Selects "<SearchTextAppTitle>" From The Textbox "Application title" Autocomplete By Typing "<OptionTextApplicationTitle>"
        When User Clicks On The "Search" Button
        Then User Should See Table "Application list entries" Has Sortable Headers "Date, Applicant, Respondent, Application title, Fee, Resulted, Status"
        # Search By Standard Applicant Code
        When User Clicks On The "Clear search" Button
        When User Toggles The Accordion "Advanced search"
        Then User Selects "<SearchTextStdApplicantCode>" From The Textbox "Standard applicant code" Autocomplete By Typing "<OptionTextStandardApplicantCode>"
        When User Clicks On The "Search" Button
        Then User Should See Table "Application list entries" Has Sortable Headers "Date, Applicant, Respondent, Application title, Fee, Resulted, Status"
        Examples:
            | OptionTextApplicationTitle | SearchTextAppTitle              | OptionTextStandardApplicantCode | SearchTextStdApplicantCode |
            | Extract                    | Extract from the Court Register | BGA                             | BGAS                       |

    @regression @applicationListEntry @ARCPOC-1811 @ARCPOC-1868 @ARCPOC-1971 @ARCPOC-1998
    Scenario: Search By Application Title; Search By Standard Applicant Code - no results found
        When User Signs In With Microsoft SSO As "user1"
        Then User Clicks On The Link Using Exact Text Match "Applications"
        Then User Sees Title of Page Contains "Applications"
        Then User Verify The Page URL Contains "/applications"
        When User Toggles The Accordion "Advanced search"
        # Search By Application Title
        Then User Selects "<OptionTextApplicationTitle>" From The Textbox "Application title" Autocomplete By Typing "<SearchTextAppTitle>"
        Then User Verifies "<Validation>" Is Visible Under The "Application title" Textbox
        When User Clicks On The "Search" Button
        Then User See "No results found." On The Page
        Then User Sees Notification Banner "Important No application list entries found Try different filters"
        # Search By Standard Applicant Code
        Then User Selects "<OptionTextStandardApplicantCode>" From The Textbox "Standard applicant code" Autocomplete By Typing "<SearchTextStdApplicantCode>"
        Then User Verifies "<Validation>" Is Visible Under The "Standard applicant code" Textbox
        When User Clicks On The "Search" Button
        Then User See "No results found." On The Page
        Then User Sees Notification Banner "Important No application list entries found Try different filters"
        Examples:
            | OptionTextApplicationTitle | SearchTextAppTitle | Validation       | OptionTextStandardApplicantCode | SearchTextStdApplicantCode |
            |                            | Extracts           | No results found |                                 | BGAB                       |
