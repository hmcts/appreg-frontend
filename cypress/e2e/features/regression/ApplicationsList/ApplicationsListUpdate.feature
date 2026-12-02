Feature: Applications List Update

    @regression @applicationsList @core @ARCPOC-214 @ARCPOC-450 @ARCPOC-799 @ARCPOC-1759 @ARCPOC-801 @ARCPOC-1748 @ARCPOC-1822 @ARCPOC-1967 @ARCPOC-1971
    Scenario Outline: Update applications list Successfully with Other location and CJA selected
        Given User Authenticates Via API As "<User>"
        When User Makes POST API Request To "/application-lists" With Body:
            | date      | time   | description   | status   | otherLocationDescription | cjaCode   | durationHours | durationMinutes |
            | <APIDate> | <Time> | <Description> | <Status> | <OtherLocation>          | <cjaCode> | <HH>          | <MM>            |
        Then User Verify Response Status Code Should Be "201"
        When User Signs In With Microsoft SSO As "<User>"
        When User Searches Application List With:
            | Date         | Time | Description   | CourtSearch | Court | Status | Other location | CJA | CJASearch |
            | <SearchDate> |      | <Description> |             |       |        |                |     |           |
        When User Clicks "<SelectButtonText>" Then "Open" Link From Menu In Row Of Table "<TableName>" With:
            | Date          | Time   | Location   | Description   | Entries   | Status   |
            | <DisplayDate> | <Time> | <Location> | <Description> | <Entries> | <Status> |
        Then User Sees Title of Page Contains "Applications list details"
        Then User Clicks On The Tab "List details"
        Then User Verify The Page URL Contains "#list-details"
        Then User Verifies The Time field "Time" Has Value "<Time>"
        Then User Verifies The "List description" Textarea Has Value "<Description>"
        Then User See "You have 188 characters remaining" On The Page
        Then User Verifies The "Court" Textbox Has Selected Value "<CourtValue>"
        Then User Verifies The "Other location description" Textbox Has Value "<OtherLocation>"
        Then User Verifies The "Criminal justice area" Textbox Has Value "<cjaCode> - <CJAValue>"
        Then User Verifies The "Duration" field Has Values hours "<HH>" and minutes "<MM>"
        Then User Clears The "List description" Textarea
        Then User See "You have 200 characters remaining" On The Page
        Then User Enters "<UpdatedDescription>" Into The "List description" Textarea
        Then User See "You have 180 characters remaining" On The Page
        Then User Clears The "Other location description" Textbox
        Then User Enters "<UpdatedOtherLocation>" Into The "Other location description" Textbox
        Then User Selects "<CJAValue>" From The Textbox "Criminal justice area" Autocomplete By Typing "<cjaCode>"
        When User Clicks On The "Update" Button
        Then User Sees Success Banner "<SuccessHeading>" Containing "<SuccessBody>"
        Then User Clicks On The Breadcrumb Link "Applications list"
        When User Searches Application List With:
            | Date         | Time | Description          | CourtSearch | Court | Status | Other location | CJA | CJASearch |
            | <SearchDate> |      | <UpdatedDescription> |             |       |        |                |     |           |
        When User Clicks "<SelectButtonText>" Then "Delete" Link From Menu In Row Of Table "<TableName>" With:
            | Date          | Time   | Location   | Description          | Entries   | Status   |
            | <DisplayDate> | <Time> | <CJAValue> | <UpdatedDescription> | <Entries> | <Status> |
        Then User Sees Warning Alert "You are about to delete this application list and all of the application list entries. This action cannot be undone."
        Then User Sees Page Heading "Check the application list and entries before deleting"
        When User Clicks On The "Yes - delete" Button
        Then User Sees Success Banner "Success Application list deleted successfully" Containing "If you believe this was in error, please contact support."
        Examples:
            | User  | TableName | SearchDate | APIDate  | DisplayDate  | Time           | Location      | Description        | Entries | Status | SelectButtonText | CourtValue | OtherLocation        | cjaCode | CJAValue      | HH | MM | UpdatedDescription         | UpdatedOtherLocation   | SuccessHeading           | SuccessBody                                        |
            | user1 | Lists     | today      | todayiso | todaydisplay | timenowhhmm-3h | Wolverhampton | Test_{SCENARIO_ID} | 0       | OPEN   | Select           |            | Other Location_21442 | B9      | Wolverhampton | 11 | 30 | Updated Test_{SCENARIO_ID} | Updated Location_21442 | Application list updated | The application list has been successfully updated |

    @regression @applicationsList @ARCPOC-214 @ARCPOC-450 @ARCPOC-799 @ARCPOC-1759 @ARCPOC-801 @ARCPOC-1967 @ARCPOC-1971
    Scenario Outline: Update applications list Successfully with Court selected
        Given User Authenticates Via API As "<User>"
        When User Makes POST API Request To "/application-lists" With Body:
            | date      | time   | description   | status   | courtLocationCode | durationHours | durationMinutes |
            | <APIDate> | <Time> | <Description> | <Status> | <Court>           | <HH>          | <MM>            |
        Then User Verify Response Status Code Should Be "201"
        When User Signs In With Microsoft SSO As "<User>"
        When User Searches Application List With:
            | Date         | Time | Description   | CourtSearch | Court | Status | Other location | CJA | CJASearch |
            | <SearchDate> |      | <Description> |             |       |        |                |     |           |
        When User Clicks "<SelectButtonText>" Then "<ButtonName>" Link From Menu In Row Of Table "<TableName>" With:
            | Date          | Time   | Location        | Description   | Entries   | Status   |
            | <DisplayDate> | <Time> | <CourtLocation> | <Description> | <Entries> | <Status> |
        Then User Sees Title of Page Contains "Applications list details"
        Then User Clicks On The Tab "List details"
        Then User Verify The Page URL Contains "#list-details"
        Then User Verifies The Date field "Date" Has Value "<SearchDate>"
        Then User Verifies The Time field "Time" Has Value "<Time>"
        Then User Verifies The "List description" Textarea Has Value "<Description>"
        Then User See "You have 188 characters remaining" On The Page
        Then User Verifies The "Court" Textbox Has Selected Value "<Court> - <CourtLocation>"
        Then User Verifies The "Other location description" Textbox Has Value "<OtherLocation>"
        Then User Verifies The "Criminal justice area" Textbox Has Value "<CJAValue>"
        Then User Verifies The "Duration" field Has Values hours "<HH>" and minutes "<MM>"
        When User Set "<UpdatedHH>" and "<UpdatedMM>" In The "Duration" Field
        Then User Clears The "List description" Textbox
        Then User See "You have 200 characters remaining" On The Page
        Then User Enters "<UpdatedDescription>" Into The "List description" Textbox
        Then User See "You have 172 characters remaining" On The Page
        Then User Clears The "Court" Textbox
        Then User Selects "<OptionText>" From The Textbox "Court" Autocomplete By Typing "<SearchText>"
        When User Clicks On The "Update" Button
        Then User Sees Success Banner "<SuccessHeading>" Containing "<SuccessBody>"
        Then User Clicks On The Breadcrumb Link "Applications list"
        When User Searches Application List With:
            | Date         | Time | Description          | CourtSearch | Court | Status | Other location | CJA | CJASearch |
            | <SearchDate> |      | <UpdatedDescription> |             |       |        |                |     |           |
        When User Clicks "<SelectButtonText>" Then "Delete" Link From Menu In Row Of Table "<TableName>" With:
            | Date          | Time   | Location     | Description          | Entries   | Status   |
            | <DisplayDate> | <Time> | <OptionText> | <UpdatedDescription> | <Entries> | <Status> |
        Then User Sees Warning Alert "You are about to delete this application list and all of the application list entries. This action cannot be undone."
        Then User Sees Page Heading "Check the application list and entries before deleting"
        When User Clicks On The "Yes - delete" Button
        Then User Sees Success Banner "Success Application list deleted successfully" Containing "If you believe this was in error, please contact support."
        Examples:
            | User   | TableName | SearchDate | APIDate  | DisplayDate  | Time           | Court  | CourtLocation                 | Description        | Entries | Status | ButtonName | SelectButtonText | OtherLocation | CJAValue | HH | MM | UpdatedDescription           | OptionText                | SearchText | UpdatedHH | UpdatedMM | SuccessHeading           | SuccessBody                                        |
            | admin1 | Lists     | today      | todayiso | todaydisplay | timenowhhmm-3h | RCJ001 | Royal Courts of Justice Set 1 | Test_{SCENARIO_ID} | 0       | OPEN   | Open       | Select           |               |          | 11 | 30 | Updated Description For Test | Cardiff Crown Court Set 4 | CCC033     | 12        | 45        | Application list updated | The application list has been successfully updated |

    @regression @applicationsList @ARCPOC-214 @ARCPOC-450 @ARCPOC-799 @ARCPOC-852 @ARCPOC-1759 @ARCPOC-801 @ARCPOC-1971
    Scenario Outline: Update applications list Successfully with field validations
        Given User Authenticates Via API As "<User>"
        When User Makes POST API Request To "/application-lists" With Body:
            | date      | time   | description   | status   | courtLocationCode | durationHours | durationMinutes |
            | <APIDate> | <Time> | <Description> | <Status> | <Court>           | <HH>          | <MM>            |
        Then User Verify Response Status Code Should Be "201"
        When User Signs In With Microsoft SSO As "<User>"
        When User Searches Application List With:
            | Date         | Time | Description   | CourtSearch | Court | Status | Other location | CJA | CJASearch |
            | <SearchDate> |      | <Description> |             |       |        |                |     |           |
        When User Clicks "Select" Then "Open" Link From Menu In Row Of Table "<TableName>" With:
            | Date          | Time   | Location        | Description   | Entries   | Status   |
            | <DisplayDate> | <Time> | <courtLocation> | <Description> | <Entries> | <Status> |
        Then User Sees Title of Page Contains "Applications list details"
        Then User Clicks On The Tab "List details"
        Then User Verify The Page URL Contains "#list-details"
        Then User Verifies The Date field "Date" Has Value "<SearchDate>"
        Then User Verifies The Time field "Time" Has Value "<Time>"
        Then User Verifies The "List description" Textarea Has Value "<Description>"
        Then User See "You have 181 characters remaining" On The Page
        Then User Verifies The "Court" Textbox Has Selected Value "<Court> - <courtLocation>"
        Then User Verifies The "Other location description" Textbox Has Value "<OtherLocation>"
        Then User Verifies The "Criminal justice area" Textbox Has Value "<CJAValue>"
        Then User Verifies The "Duration" field Has Values hours "<HH>" and minutes "<MM>"
        When User Clears The Date Field "Date"
        When User Clears The Time Field "Time"
        Then User Clears The "List description" Textarea
        Then User See "You have 200 characters remaining" On The Page
        Then User Clears The "Court" Textbox
        When User Clicks On The "Update" Button
        Then User Sees Validation Error Banner "There is a problem Enter day, month and year Enter valid hours and minutes Enter a description Enter a court, or an other location and criminal justice area"
        When User Set Date Field "Date" To "<InvalidSearchDate>"
        When User Clicks On The "Update" Button
        Then User Sees Validation Error Banner "There is a problem Enter a valid date Enter valid hours and minutes Enter a description Enter a court, or an other location and criminal justice area"
        When User Set Date Field "Date" To "<UpdatedSearchDate>"
        When User Set Time Field "Time" To "<InvalidTime1>"
        When User Clicks On The "Update" Button
        Then User Sees Validation Error Banner "There is a problem Enter valid hours and minutes Enter a description Enter a court, or an other location and criminal justice area"
        When User Clears The Time Field "Time"
        When User Set Time Field "Time" To "<InvalidTime2>"
        When User Clicks On The "Update" Button
        Then User Sees Validation Error Banner "There is a problem Enter valid hours and minutes Enter a description Enter a court, or an other location and criminal justice area"
        When User Clears The Time Field "Time"
        When User Set Time Field "Time" To "<InvalidTime3>"
        When User Clicks On The "Update" Button
        Then User Sees Validation Error Banner "There is a problem Enter a valid time between 00:00 and 23:59 Enter a description Enter a court, or an other location and criminal justice area"
        When User Set Time Field "Time" To "<UpdatedTime>"
        Then User Enters "<UpdatedDescription>" Into The "List description" Textarea
        Then User See "You have 164 characters remaining" On The Page
        When User Clicks On The "Update" Button
        Then User Sees Validation Error Banner "There is a problem Enter a court, or an other location and criminal justice area"
        Then User Enters "<UpdatedOtherLocation>" Into The "Other location description" Textbox
        When User Clicks On The "Update" Button
        Then User Sees Validation Error Banner "There is a problem Enter a court, or an other location and criminal justice area"
        Then User Enters "<InvalidCJAValue>" Into The "Criminal justice area" Textbox
        When User Clicks On The "Update" Button
        Then User Sees Validation Error Banner "There is a problem Criminal justice area not found"
        Then User Clears The "Criminal justice area" Textbox
        Then User Clears The "Other location description" Textbox
        Then User Enters "<InvalidCourtValue>" Into The "Court" Textbox
        When User Clicks On The "Update" Button
        Then User Sees Validation Error Banner "There is a problem Court location not found"
        Then User Clears The "Court" Textbox
        Then User Selects "<OptionText>" From The Textbox "Court" Autocomplete By Typing "<SearchText>"
        When User Set "<UpdatedHH>" and "<UpdatedMM>" In The "Duration" Field
        When User Clicks On The "Update" Button
        Then User Sees Success Banner "<SuccessHeading>" Containing "<SuccessBody>"
        Examples:
            | User  | TableName | APIDate  | DisplayDate  | SearchDate | Time           | Court  | courtLocation                 | Description               | Status | Entries | InvalidSearchDate | UpdatedSearchDate | InvalidTime1 | InvalidTime2 | InvalidTime3 | UpdatedTime | UpdatedDescription                         | InvalidStatus | OtherLocation | CJAValue | HH | MM | OptionText                | SearchText | UpdatedHH | UpdatedMM | UpdatedOtherLocation           | InvalidCJAValue | InvalidCourtValue | SuccessHeading           | SuccessBody                                        |
            | user1 | Lists     | todayiso | todaydisplay | today      | timenowhhmm-3h | RCJ001 | Royal Courts of Justice Set 1 | Test Update {SCENARIO_ID} | OPEN   | 0       | 32/13/2025        | 12/12/2025        | 44:*SKIP*    | *SKIP*:33    | 46:70        | 16:30       | Updated Description For Test {SCENARIO_ID} | Choose        |               |          | 11 | 30 | Cardiff Crown Court Set 4 | CCC033     | 3         | 45        | Updated Location {SCENARIO_ID} | InvalidCJA      | InvalidCourt      | Application list updated | The application list has been successfully updated |

    @regression @applicationsList @ARCPOC-214 @ARCPOC-1073 @ARCPOC-1191 @ARCPOC-1759 @ARCPOC-1843 @ARCPOC-1967 @ARCPOC-1971
    Scenario Outline: Close application list with NO ALE
        Given User Authenticates Via API As "<User>"
        When User Makes POST API Request To "/application-lists" With Body:
            | date      | time   | description   | status               | courtLocationCode | durationHours | durationMinutes |
            | <APIDate> | <Time> | <Description> | <BeforeUpdateStatus> | <Court>           |               |                 |
        Then User Verify Response Status Code Should Be "201"
        Then User Stores Response Body Property "id" As "listId"
        When User Signs In With Microsoft SSO As "<User>"
        When User Searches Application List With:
            | Date         | Time | Description   | CourtSearch | Court | Status | Other location | CJA | CJASearch |
            | <SearchDate> |      | <Description> |             |       |        |                |     |           |
        When User Clicks "Select" Then "Open" Link From Menu In Row Of Table "<TableName>" With:
            | Date          | Time   | Location        | Description   | Entries | Status |
            | <DisplayDate> | <Time> | <courtLocation> | <Description> | 0       | OPEN   |
        Then User Sees Title of Page Contains "Applications list details"
        Then User Clicks On The Tab "List details"
        Then User Verify The Page URL Contains "#list-details"
        When User Clicks "Actions" Then "Close list" From The Page Header Menu
        Then User Sees Validation Error Banner "There is a problem Please enter a positive value for either hours or minutes to close this list. Press update to save the changes"
        When User Clears The Duration Field "Duration"
        When User Set "<durationHours>" and "<durationMinutes>" In The "Duration" Field
        When User Clicks On The "Update" Button
        Then User Sees Success Banner "Success" Containing "The application list has been successfully updated"
        When User Clicks "Actions" Then "Close list" From The Page Header Menu
        Then User Sees Warning Alert "This action will close the list, and no further updates to the applications will be allowed"
        Then User See "Are you sure you want to close this application list?" On The Page
        Then User Clicks On The Link "Cancel"
        Then User Verify The Page URL Contains "#list-details"
        When User Clicks "Actions" Then "Close list" From The Page Header Menu
        Then User Sees Warning Alert "This action will close the list, and no further updates to the applications will be allowed"
        Then User See "Are you sure you want to close this application list?" On The Page
        When User Clicks On The "Continue" Button
        Then User Sees Success Banner "Application list closed successfully" Containing "If you believe this was in error, please contact support."
        # ARCPOC-1843: Verify After Close List, Actions Menu is not available
        Given User Navigates To The URL "/applications-list/:listId"
        Then User Clicks On The Tab "List details"
        Then User See "This application list is view-only. Closed lists cannot be changed." On The Page
        Then User Should Not See The Link "Create application"
        Then User Should Not See The Button "Actions" In The Page Header
        Then User Should Not See The Button "Update"
        Examples:
            | User  | TableName | APIDate  | DisplayDate  | SearchDate | Time           | Court  | courtLocation                 | Description        | Status     | BeforeUpdateStatus | durationHours | durationMinutes |
            | user1 | Lists     | todayiso | todaydisplay | today      | timenowhhmm-3h | RCJ001 | Royal Courts of Justice Set 1 | Test {SCENARIO_ID} | Close list | OPEN               | 3             | 3               |

    @regression @applicationsList @ARCPOC-214 @ARCPOC-1073 @ARCPOC-1191 @ARCPOC-1437 @ARCPOC-1567 @ARCPOC-1759 @ARCPOC-1843 @ARCPOC-1769 @ARCPOC-1956 @ARCPOC-1967 @ARCPOC-1971
    Scenario Outline: Close application list with One ALE
        Given User Authenticates Via API As "<User>"
        When User Makes POST API Request To "/application-lists" With Body:
            | date      | time   | description   | status               | courtLocationCode | durationHours | durationMinutes |
            | <APIDate> | <Time> | <Description> | <BeforeUpdateStatus> | <Court>           |               |                 |
        Then User Verify Response Status Code Should Be "201"
        Then User Stores Response Body Property "id" As "listId"
        When User Makes POST API Request To "/application-lists/:listId/entries" With Object Builder:
            | standardApplicantCode                         | null                                |
            | applicationCode                               | MX99009                             |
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
            | feeStatuses.0.paymentReference                |                                     |
            | feeStatuses.0.paymentStatus                   | <feeStatusDue>                      |
            | feeStatuses.0.statusDate                      | <feeStatusDate>                     |
            | hasOffsiteFee                                 | false                               |
            | caseReference                                 | CASE-{RANDOM}                       |
            | accountNumber                                 | ACC-{RANDOM}                        |
            | notes                                         | Case noted with ref {SCENARIO_ID}   |
            | lodgementDate                                 | todayiso                            |
        Then User Verify Response Status Code Should Be "201"
        Then User Stores Response Body Property "id" As "entryId"
        When User Signs In With Microsoft SSO As "<User>"
        When User Searches Application List With:
            | Date         | Time | Description   | CourtSearch | Court | Status | Other location | CJA | CJASearch |
            | <SearchDate> |      | <Description> |             |       |        |                |     |           |
        When User Clicks "Select" Then "Open" Link From Menu In Row Of Table "<TableName>" With:
            | Date          | Time   | Location        | Description   | Entries | Status |
            | <DisplayDate> | <Time> | <courtLocation> | <Description> | 1       | OPEN   |
        Then User Sees Title of Page Contains "Applications list details"
        Then User Clicks On The Tab "List details"
        Then User Verify The Page URL Contains "#list-details"
        When User Clicks "Actions" Then "Close list" From The Page Header Menu
        # Duration Hours and Minutes are provided
        Then User Sees Validation Error Banner "There is a problem Please enter a positive value for either hours or minutes to close this list. Press update to save the changes"
        When User Clears The Duration Field "Duration"
        When User Set "<durationHours>" and "<durationMinutes>" In The "Duration" Field
        When User Clicks On The "Update" Button
        Then User Sees Success Banner "Success" Containing "The application list has been successfully updated"
        When User Clicks "Actions" Then "Close list" From The Page Header Menu
        Then User Sees Warning Alert "This action will close the list, and no further updates to the applications will be allowed"
        Then User See "Are you sure you want to close this application list?" On The Page
        When User Clicks On The "Continue" Button
        Then User Sees Validation Error Banner "There is a problem List cannot be closed. Please result all the applications in the list and try again"
        # ALE is resulted
        When User Makes POST API Request To "/application-lists/:listId/entries/:entryId/results" With Json Body
            """
            {
                "resultCode": "RTC",
                "wordingFields": [
                    {
                        "key": "Date",
                        "value": "24-02-2026"
                    },
                    {
                        "key": "Courthouse",
                        "value": "London Courthouse"
                    }
                ]
            }
            """
        Then User Verify Response Status Code Should Be "201"
        Then User Stores Response Body Property "id" As "resultId"
        When User Refreshes The Page
        When User Clicks "Actions" Then "Close list" From The Page Header Menu
        Then User Sees Warning Alert "This action will close the list, and no further updates to the applications will be allowed"
        Then User See "Are you sure you want to close this application list?" On The Page
        When User Clicks On The "Continue" Button
        Then User Sees Validation Error Banner "There is a problem List cannot be closed. No Official is recorded against any of the applications in the list."
        # Official is provided for ALE
        When User Makes PUT API Request To "/application-lists/:listId/entries/:entryId" With Object Builder:
            | standardApplicantCode                         | null                                |
            | applicationCode                               | MX99009                             |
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
            | feeStatuses.0.paymentReference                |                                     |
            | feeStatuses.0.paymentStatus                   | <feeStatusDue>                      |
            | feeStatuses.0.statusDate                      | <feeStatusDate>                     |
            | hasOffsiteFee                                 | false                               |
            | caseReference                                 | CASE-{RANDOM}                       |
            | accountNumber                                 | ACC-{RANDOM}                        |
            | notes                                         | Case noted with ref {SCENARIO_ID}   |
            | officials.0.title                             | Mr                                  |
            | officials.0.surname                           | Turner {SCENARIO_ID}                |
            | officials.0.forename                          | Graham                              |
            | officials.0.type                              | MAGISTRATE                          |
        Then User Verify Response Status Code Should Be "200"
        When User Refreshes The Page
        When User Clicks "Actions" Then "Close list" From The Page Header Menu
        Then User Sees Warning Alert "This action will close the list, and no further updates to the applications will be allowed"
        Then User See "Are you sure you want to close this application list?" On The Page
        When User Clicks On The "Continue" Button
        Then User Sees Validation Error Banner "There is a problem List cannot be closed. At least one application does not have a Paid or Remitted fee status."
        # Fee with status PAID is provided for ALE
        When User Makes PUT API Request To "/application-lists/:listId/entries/:entryId" With Object Builder:
            | standardApplicantCode                         | null                                |
            | applicationCode                               | MX99009                             |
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
            | feeStatuses.0.paymentReference                | <feeStatusPaidReference>            |
            | feeStatuses.0.paymentStatus                   | <feeStatusPaid>                     |
            | feeStatuses.0.statusDate                      | <feeStatusDate>                     |
            | hasOffsiteFee                                 | false                               |
            | caseReference                                 | CASE-{RANDOM}                       |
            | accountNumber                                 | ACC-{RANDOM}                        |
            | notes                                         | Case noted with ref {SCENARIO_ID}   |
            | officials.0.title                             | Mr                                  |
            | officials.0.surname                           | Turner {SCENARIO_ID}                |
            | officials.0.forename                          | Graham                              |
            | officials.0.type                              | MAGISTRATE                          |
        Then User Verify Response Status Code Should Be "200"
        When User Refreshes The Page
        When User Clicks "Actions" Then "Close list" From The Page Header Menu
        Then User Sees Warning Alert "This action will close the list, and no further updates to the applications will be allowed"
        Then User See "Are you sure you want to close this application list?" On The Page
        When User Clicks On The "Continue" Button
        Then User Sees Success Banner "Application list closed successfully" Containing "If you believe this was in error, please contact support."
        # Verify Select Button sub menu option for AL with status CLOSED
        When User Searches Application List With:
            | Date         | Time | Description   | CourtSearch | Court | Status | Other location | CJA | CJASearch |
            | <SearchDate> |      | <Description> |             |       |        |                |     |           |
        When User Clicks "Select" In Row Of Table "Lists" And Verify Menu Options "Print page,  Print continuous"
            | Date          | Time   | Location        | Description   | Entries | Status |
            | <DisplayDate> | <Time> | <courtLocation> | <Description> | 1       | CLOSED |
        # ARCPOC-1843: Verify After Close List, Actions Menu is not available
        Given User Navigates To The URL "/applications-list/:listId"
        Then User See "This application list is view-only. Closed lists cannot be changed." On The Page
        Then User Should Not See The Link "Create application"
        Then User Clicks On The Tab "List details"
        Then User Should Not See The Button "Actions" In The Page Header
        Then User Should Not See The Button "Update"
        Then User Clicks On The Tab "Applications"
        Then User Should See The Button "Actions" Is Disabled
        When User Checks The Select All Checkbox In Table "Entries"
        Then User Should See The Button "Actions" Is Enabled
        When User Clicks On The "Actions" Button
        Then User Should See The Button "Print continuous"
        Then User Should See The Button "Print page"
        # ARCPOC-1437 Verify Closed ALE cannot be opened
        Then User Clicks On The Link Using Exact Text Match "Applications"
        Then User Verify The Page URL Contains "/applications"
        When User Searches Applications With:
            | Date  | CourtSearch | Court | Applicant organisation | Applicant surname | Respondent organisation | Respondent surname | Select application status | Respondent post code | CJASearch | Criminal justice area | Other location description | Standard applicant code | Account reference |
            | today |             |       |                        |                   |                         |                    |                           |                      |           |                       |                            |                         | ACC-{RANDOM}      |
        Then User Should See Table "Application list entries" Header "Date" Is Not Sortable
        Then User Should See Table "Application list entries" Has Sortable Headers "Applicant, Respondent, Application title, Fee, Resulted, Status"
        Then User Verify "Open" Button Is Not Present In Row Of Table "Application list entries" With:
            | Date          | Applicant                  | Respondent                | Application title                                        | Fee | Resulted | Status |
            | <DisplayDate> | Henry Taylor {SCENARIO_ID} | Emily Clark {SCENARIO_ID} | Application for order re public health measures (person) | Yes | Yes      | CLOSED |

        Examples:
            | User  | TableName | APIDate  | DisplayDate  | SearchDate | Time           | Court  | courtLocation                 | Description        | Status | BeforeUpdateStatus | durationHours | durationMinutes | feeStatusPaidReference | feeStatusDue | feeStatusDate | feeStatusPaid |
            | user1 | Lists     | todayiso | todaydisplay | today      | timenowhhmm-3h | RCJ001 | Royal Courts of Justice Set 1 | Test {SCENARIO_ID} | CLOSED | OPEN               | 3             | 3               | REF-{RANDOM}           | DUE          | todayiso      | PAID          |
